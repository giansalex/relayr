import type { EncodeObject } from '@cosmjs/proto-signing'
import { GasPrice, calculateFee } from '@cosmjs/stargate'
import { Any } from 'cosmjs-types/google/protobuf/any'
import { MsgRecvPacket, MsgTimeout } from 'cosmjs-types/ibc/core/channel/v1/tx'
import { MsgUpdateClient } from 'cosmjs-types/ibc/core/client/v1/tx'
import { Header as TendermintClientHeader } from 'cosmjs-types/ibc/lightclients/tendermint/v1/tendermint'
import { chainConfig } from '../config/chains'
import { fetchClientInfo, fetchConsensusStateTimeMs, type ClientInfo, type Height } from './clientstate'
import { getSigningClient } from './clients'
import { RelayError } from './errors'
import { formatAmount } from './format'
import { getDirectSigner } from './keplr'
import { fetchLatestBlock, fetchUnreceivedSequences } from './lcd'
import { buildHeader } from './header'
import type { PendingPacket } from './packets'
import { fetchRecvProof, fetchTimeoutProof } from './proofs'

export type RelayKind = 'recv' | 'timeout'

export interface RelaySuccess {
  /** 'noop' = tx succeeded but another relayer had already delivered the packet */
  kind: 'success' | 'noop'
  txHash: string
  height: number
  gasFee: string
  /** chain the tx was broadcast on (recv → dst, timeout → src) */
  broadcastChainId: string
}

function packetProto(p: PendingPacket) {
  return {
    sequence: p.sequence,
    sourcePort: p.pair.port,
    sourceChannel: p.pair.srcChannel,
    destinationPort: p.pair.port,
    destinationChannel: p.pair.dstChannel,
    data: p.data,
    timeoutHeight: p.timeoutHeight,
    timeoutTimestamp: p.timeoutTimestamp,
  }
}

function updateClientMsg(clientId: string, header: TendermintClientHeader, signer: string): EncodeObject {
  return {
    typeUrl: '/ibc.core.client.v1.MsgUpdateClient',
    value: MsgUpdateClient.fromPartial({
      clientId,
      clientMessage: Any.fromPartial({
        typeUrl: '/ibc.lightclients.tendermint.v1.Header',
        value: TendermintClientHeader.encode(header).finish(),
      }),
      signer,
    }),
  }
}

function requireActive(client: ClientInfo): void {
  if (client.status !== 'Active') {
    throw new RelayError('client-expired', `light client ${client.clientId} is ${client.status}`)
  }
}

function requireIntact(p: PendingPacket): void {
  if (!p.commitmentOk) {
    throw new RelayError('bad-packet', `packet ${p.sequence} does not match its on-chain commitment`)
  }
}

async function broadcast(
  chainId: string,
  signerAddress: string,
  msgs: EncodeObject[],
  successEvent: string,
): Promise<RelaySuccess> {
  const config = chainConfig(chainId)
  const signer = await getDirectSigner(chainId)
  const client = await getSigningClient(chainId, signer)
  try {
    let res = await client.signAndBroadcast(signerAddress, msgs, 1.4)
    if (res.code === 11) {
      // out of gas at execution — one retry with a fatter multiplier
      res = await client.signAndBroadcast(signerAddress, msgs, 1.8)
    } else if (res.code === 32) {
      // account sequence race — signAndBroadcast refetches the sequence
      res = await client.signAndBroadcast(signerAddress, msgs, 1.4)
    }
    if (res.code !== 0) {
      throw new Error(res.rawLog ?? `tx failed with code ${res.code}`)
    }
    const fee = calculateFee(Number(res.gasWanted), GasPrice.fromString(config.gasPrice))
    return {
      // ibc-go turns redundant relays into no-op successes with no packet event
      kind: res.events.some((e) => e.type === successEvent) ? 'success' : 'noop',
      txHash: res.transactionHash,
      height: res.height,
      gasFee: `${formatAmount(fee.amount[0]?.amount ?? '0', config.decimals)} ${config.displayDenom}`,
      broadcastChainId: chainId,
    }
  } finally {
    client.disconnect()
  }
}

/** Deliver a pending packet: MsgRecvPacket on the destination chain. */
export async function relayRecvPacket(p: PendingPacket, signerAddress: string): Promise<RelaySuccess> {
  requireIntact(p)

  // races with public relayers are the common case — re-check before signing
  const unreceived = await fetchUnreceivedSequences(p.pair.dst, p.pair.dstChannel, [p.sequence])
  if (!unreceived.has(p.sequence)) {
    throw new RelayError('already-relayed', `packet ${p.sequence} was already received`)
  }

  const client = await fetchClientInfo(p.pair.dst, p.pair.dstChannel)
  requireActive(client)

  const srcRevision = chainConfig(p.pair.src).revisionNumber
  const msgs: EncodeObject[] = []
  let proofHeight: Height
  if (BigInt(p.sendHeight) < client.latestHeight.revisionHeight) {
    // the client has already seen the packet — prove against its latest consensus state
    proofHeight = client.latestHeight
  } else {
    // client is behind the packet: batch [MsgUpdateClient, MsgRecvPacket] in one tx
    const built = await buildHeader(p.pair.src, client.latestHeight)
    msgs.push(updateClientMsg(client.clientId, built.header, signerAddress))
    proofHeight = { revisionNumber: srcRevision, revisionHeight: BigInt(built.height) }
  }

  const proof = await fetchRecvProof(p.pair, p.sequence, proofHeight)
  msgs.push({
    typeUrl: '/ibc.core.channel.v1.MsgRecvPacket',
    value: MsgRecvPacket.fromPartial({
      packet: packetProto(p),
      proofCommitment: proof,
      proofHeight,
      signer: signerAddress,
    }),
  })
  return broadcast(p.pair.dst, signerAddress, msgs, 'recv_packet')
}

function nsFromMs(ms: number): bigint {
  return BigInt(ms) * 1_000_000n
}

/** Refund an expired packet: MsgTimeout on the SOURCE chain. */
export async function relayTimeout(p: PendingPacket, signerAddress: string): Promise<RelaySuccess> {
  requireIntact(p)

  const unreceived = await fetchUnreceivedSequences(p.pair.dst, p.pair.dstChannel, [p.sequence])
  if (!unreceived.has(p.sequence)) {
    throw new RelayError('already-relayed', `packet ${p.sequence} was delivered before its timeout`)
  }

  // the source chain's light client of the destination
  const client = await fetchClientInfo(p.pair.src, p.pair.srcChannel)
  requireActive(client)

  const dstRevision = chainConfig(p.pair.dst).revisionNumber
  const heightElapsedAt = (h: Height) =>
    p.timeoutHeight.revisionHeight > 0n &&
    h.revisionNumber === p.timeoutHeight.revisionNumber &&
    h.revisionHeight >= p.timeoutHeight.revisionHeight
  const timeElapsedAt = (ns: bigint) => p.timeoutTimestamp > 0n && ns >= p.timeoutTimestamp

  // ibc-go verifies the timeout against the consensus state AT the proof height,
  // not the live destination chain
  const consTimeMs = await fetchConsensusStateTimeMs(p.pair.src, client.clientId, client.latestHeight)
  const msgs: EncodeObject[] = []
  let proofHeight: Height
  if (heightElapsedAt(client.latestHeight) || timeElapsedAt(nsFromMs(consTimeMs))) {
    proofHeight = client.latestHeight
  } else {
    const live = await fetchLatestBlock(p.pair.dst)
    const liveHeight: Height = { revisionNumber: dstRevision, revisionHeight: BigInt(live.height) }
    if (!heightElapsedAt(liveHeight) && !timeElapsedAt(nsFromMs(live.timeMs))) {
      throw new RelayError('timeout-not-reached', `packet ${p.sequence} has not timed out on ${p.pair.dst} yet`)
    }
    // elapsed live but the client hasn't seen it — update the client first
    const built = await buildHeader(p.pair.dst, client.latestHeight)
    msgs.push(updateClientMsg(client.clientId, built.header, signerAddress))
    proofHeight = { revisionNumber: dstRevision, revisionHeight: BigInt(built.height) }
  }

  const proof = await fetchTimeoutProof(p.pair, p.sequence, proofHeight)
  msgs.push({
    typeUrl: '/ibc.core.channel.v1.MsgTimeout',
    value: MsgTimeout.fromPartial({
      packet: packetProto(p),
      proofUnreceived: proof,
      proofHeight,
      // ignored for UNORDERED (ICS-20) channels; matches Hermes/ts-relayer
      nextSequenceRecv: p.sequence,
      signer: signerAddress,
    }),
  })
  return broadcast(p.pair.src, signerAddress, msgs, 'timeout_packet')
}

/** Manually advance the light client living ON hostChain that tracks the channel's counterparty. */
export async function relayUpdateClient(
  hostChainId: string,
  counterpartyChainId: string,
  hostChannelId: string,
  signerAddress: string,
): Promise<RelaySuccess> {
  const client = await fetchClientInfo(hostChainId, hostChannelId)
  // MsgUpdateClient cannot revive an Expired/Frozen client (governance-only) — fail fast
  requireActive(client)
  const built = await buildHeader(counterpartyChainId, client.latestHeight)
  const msg = updateClientMsg(client.clientId, built.header, signerAddress)
  return broadcast(hostChainId, signerAddress, [msg], 'update_client')
}
