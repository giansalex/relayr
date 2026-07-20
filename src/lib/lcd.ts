import { fromBase64 } from '@cosmjs/encoding'
import { chainConfig } from '../config/chains'

export async function lcdGet<T>(chainId: string, path: string): Promise<T> {
  const config = chainConfig(chainId)
  let lastError: unknown
  for (const base of config.rest) {
    try {
      const res = await fetch(`${base}${path}`)
      if (!res.ok) throw new Error(`${res.status} from ${base}${path}`)
      return (await res.json()) as T
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`all REST endpoints failed for ${chainId}`)
}

export interface PacketCommitment {
  sequence: bigint
  /** sha256 commitment bytes, for integrity-checking reconstructed packets */
  commitment: Uint8Array
}

const CHANNELS_PATH = '/ibc/core/channel/v1/channels'

export async function fetchPacketCommitments(
  chainId: string,
  channelId: string,
  cap = 500,
): Promise<PacketCommitment[]> {
  const out: PacketCommitment[] = []
  let nextKey: string | null = null
  do {
    const params = new URLSearchParams({ 'pagination.limit': '100' })
    if (nextKey) params.set('pagination.key', nextKey)
    const res: {
      commitments: { sequence: string; data: string }[]
      pagination?: { next_key: string | null }
    } = await lcdGet(
      chainId,
      `${CHANNELS_PATH}/${channelId}/ports/transfer/packet_commitments?${params}`,
    )
    for (const c of res.commitments) {
      out.push({ sequence: BigInt(c.sequence), commitment: fromBase64(c.data) })
    }
    nextKey = res.pagination?.next_key ?? null
  } while (nextKey && out.length < cap)
  return out
}

/** Sequences (from the source's commitments) not yet received on the destination. */
export async function fetchUnreceivedSequences(
  dstChainId: string,
  dstChannelId: string,
  sequences: bigint[],
): Promise<Set<bigint>> {
  const unreceived = new Set<bigint>()
  for (let i = 0; i < sequences.length; i += 100) {
    const chunk = sequences.slice(i, i + 100)
    const res: { sequences?: string[] } = await lcdGet(
      dstChainId,
      `${CHANNELS_PATH}/${dstChannelId}/ports/transfer/packet_commitments/${chunk.join(',')}/unreceived_packets`,
    )
    for (const s of res.sequences ?? []) unreceived.add(BigInt(s))
  }
  return unreceived
}

/** Count of packets delivered to dst whose acknowledgements haven't returned to src. */
export async function fetchAwaitingAckCount(
  srcChainId: string,
  srcChannelId: string,
  dstChainId: string,
  dstChannelId: string,
): Promise<number> {
  const acks: { acknowledgements?: { sequence: string }[] } = await lcdGet(
    dstChainId,
    `${CHANNELS_PATH}/${dstChannelId}/ports/transfer/packet_acknowledgements?pagination.limit=100`,
  )
  const sequences = (acks.acknowledgements ?? []).map((a) => a.sequence)
  let count = 0
  for (let i = 0; i < sequences.length; i += 100) {
    const chunk = sequences.slice(i, i + 100)
    const res: { sequences?: string[] } = await lcdGet(
      srcChainId,
      `${CHANNELS_PATH}/${srcChannelId}/ports/transfer/packet_commitments/${chunk.join(',')}/unreceived_acks`,
    )
    count += res.sequences?.length ?? 0
  }
  return count
}

export interface LatestBlock {
  height: number
  timeMs: number
}

export async function fetchLatestBlock(chainId: string): Promise<LatestBlock> {
  const res: { block: { header: { height: string; time: string } } } = await lcdGet(
    chainId,
    '/cosmos/base/tendermint/v1beta1/blocks/latest',
  )
  return {
    height: Number(res.block.header.height),
    timeMs: new Date(res.block.header.time).getTime(),
  }
}
