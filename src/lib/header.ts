import type {
  CometClient,
  ReadonlyDateWithNanoseconds,
  ValidatorPubkey,
} from '@cosmjs/tendermint-rpc'
import { Timestamp } from 'cosmjs-types/google/protobuf/timestamp'
import { Header as TendermintClientHeader } from 'cosmjs-types/ibc/lightclients/tendermint/v1/tendermint'
import { Commit, Header as TmHeader, SignedHeader } from 'cosmjs-types/tendermint/types/types'
import { ValidatorSet, type BlockIDFlag } from 'cosmjs-types/tendermint/types/validator'
import { PublicKey } from 'cosmjs-types/tendermint/crypto/keys'
import { getCometClient } from './clients'
import type { Height } from './clientstate'

// Ports of ts-relayer's buildHeader machinery: convert Comet RPC responses into
// the proto shapes ibc-go's 07-tendermint client verifies.

function timestampFromDate(date: ReadonlyDateWithNanoseconds): Timestamp {
  const ms = date.getTime()
  return Timestamp.fromPartial({
    seconds: BigInt(Math.floor(ms / 1000)),
    nanos: (ms % 1000) * 1_000_000 + (date.nanoseconds ?? 0),
  })
}

function mapPubkey(pubkey: ValidatorPubkey | undefined): PublicKey | undefined {
  if (!pubkey) return undefined
  if (pubkey.algorithm === 'ed25519') return PublicKey.fromPartial({ ed25519: pubkey.data })
  if (pubkey.algorithm === 'secp256k1') return PublicKey.fromPartial({ secp256k1: pubkey.data })
  throw new Error(`unsupported validator pubkey algorithm: ${(pubkey as { algorithm: string }).algorithm}`)
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

async function getSignedHeader(comet: CometClient, height?: number): Promise<SignedHeader> {
  const { header, commit } = await comet.commit(height)
  const protoHeader = TmHeader.fromPartial({
    version: { block: BigInt(header.version.block), app: BigInt(header.version.app) },
    chainId: header.chainId,
    height: BigInt(header.height),
    time: timestampFromDate(header.time),
    lastBlockId: {
      hash: header.lastBlockId?.hash ?? new Uint8Array(),
      partSetHeader: header.lastBlockId?.parts,
    },
    lastCommitHash: header.lastCommitHash,
    dataHash: header.dataHash,
    validatorsHash: header.validatorsHash,
    nextValidatorsHash: header.nextValidatorsHash,
    consensusHash: header.consensusHash,
    appHash: header.appHash,
    lastResultsHash: header.lastResultsHash,
    evidenceHash: header.evidenceHash,
    proposerAddress: header.proposerAddress,
  })
  const protoCommit = Commit.fromPartial({
    height: BigInt(commit.height),
    round: commit.round,
    blockId: { hash: commit.blockId.hash, partSetHeader: commit.blockId.parts },
    signatures: commit.signatures.map((sig) => ({
      // same numeric wire values, distinct TS enums in tendermint-rpc vs cosmjs-types
      blockIdFlag: sig.blockIdFlag as number as BlockIDFlag,
      validatorAddress: sig.validatorAddress ?? new Uint8Array(),
      timestamp: sig.timestamp ? timestampFromDate(sig.timestamp) : undefined,
      signature: sig.signature ?? new Uint8Array(),
    })),
  })
  return SignedHeader.fromPartial({ header: protoHeader, commit: protoCommit })
}

async function getValidatorSet(
  comet: CometClient,
  height: number,
  proposerAddress: Uint8Array | undefined,
): Promise<ValidatorSet> {
  const { validators } = await comet.validatorsAll(height)
  const mapped = validators.map((v) => ({
    address: v.address,
    pubKey: mapPubkey(v.pubkey),
    votingPower: v.votingPower,
    proposerPriority: v.proposerPriority !== undefined ? BigInt(v.proposerPriority) : undefined,
  }))
  const totalVotingPower = validators.reduce((sum, v) => sum + v.votingPower, 0n)
  // tendermint's ValidatorSetFromProto rejects a nil proposer, so it must be set
  const proposer = proposerAddress ? mapped.find((v) => bytesEqual(v.address, proposerAddress)) : undefined
  return ValidatorSet.fromPartial({ validators: mapped, totalVotingPower, proposer })
}

export interface BuiltHeader {
  header: TendermintClientHeader
  /** the height this header updates the client to */
  height: number
}

/**
 * Build the MsgUpdateClient payload proving srcChain's latest block to a
 * counterparty light client whose most recent consensus state is trustedHeight.
 */
export async function buildHeader(srcChainId: string, trustedHeight: Height): Promise<BuiltHeader> {
  const comet = await getCometClient(srcChainId)
  const signedHeader = await getSignedHeader(comet)
  const targetHeight = Number(signedHeader.header!.height)

  // trusted validators = the valset at trustedHeight + 1 (validated against the
  // nextValidatorsHash stored in the trusted consensus state)
  const trustedValHeight = Number(trustedHeight.revisionHeight) + 1
  const [validatorSet, trustedBlock] = await Promise.all([
    getValidatorSet(comet, targetHeight, signedHeader.header!.proposerAddress),
    comet.block(trustedValHeight),
  ])
  const trustedValidators = await getValidatorSet(
    comet,
    trustedValHeight,
    trustedBlock.block.header.proposerAddress,
  )

  return {
    header: TendermintClientHeader.fromPartial({
      signedHeader,
      validatorSet,
      trustedHeight,
      trustedValidators,
    }),
    height: targetHeight,
  }
}
