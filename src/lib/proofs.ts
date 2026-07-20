import { toAscii } from '@cosmjs/encoding'
import { CommitmentProof } from 'cosmjs-types/cosmos/ics23/v1/proofs'
import { MerkleProof } from 'cosmjs-types/ibc/core/commitment/v1/commitment'
import type { ChannelPair } from '../config/channels'
import { getCometClient } from './clients'
import type { Height } from './clientstate'
import { RelayError } from './errors'

/**
 * Proven query against the ibc store. The proof for state at height H lives in
 * block H+1's appHash, so we query at proofHeight − 1 to verify against the
 * counterparty's consensus state at exactly proofHeight.
 */
async function fetchAbciProof(
  chainId: string,
  key: string,
  proofHeight: Height,
  expectValue: boolean,
): Promise<Uint8Array> {
  const comet = await getCometClient(chainId)
  const res = await comet.abciQuery({
    path: '/store/ibc/key',
    data: toAscii(key),
    prove: true,
    height: Number(proofHeight.revisionHeight) - 1,
  })
  if (res.code !== 0) {
    throw new Error(`proof query failed on ${chainId} (${res.code}): ${res.log}`)
  }
  if (expectValue && res.value.length === 0) {
    throw new RelayError(
      'stale-client',
      `no commitment at ${key} on ${chainId} at height ${proofHeight.revisionHeight - 1n} — state not yet visible to the light client`,
    )
  }
  if (!expectValue && res.value.length > 0) {
    throw new RelayError('already-relayed', 'a packet receipt exists — the packet was delivered')
  }
  const ops = res.proof?.ops ?? []
  if (ops.length === 0) throw new Error(`RPC on ${chainId} returned no merkle proof`)
  const proofs = ops.map((op) => CommitmentProof.decode(op.data))
  return MerkleProof.encode(MerkleProof.fromPartial({ proofs })).finish()
}

/** Existence proof of the packet commitment on the source chain. */
export function fetchRecvProof(pair: ChannelPair, sequence: bigint, proofHeight: Height): Promise<Uint8Array> {
  return fetchAbciProof(
    pair.src,
    `commitments/ports/${pair.port}/channels/${pair.srcChannel}/sequences/${sequence}`,
    proofHeight,
    true,
  )
}

/** Absence proof of the packet receipt on the destination chain. */
export function fetchTimeoutProof(pair: ChannelPair, sequence: bigint, proofHeight: Height): Promise<Uint8Array> {
  return fetchAbciProof(
    pair.dst,
    `receipts/ports/${pair.port}/channels/${pair.dstChannel}/sequences/${sequence}`,
    proofHeight,
    false,
  )
}
