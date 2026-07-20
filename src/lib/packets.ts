import { sha256 } from '@cosmjs/crypto'
import type { ChannelPair } from '../config/channels'
import { fetchPacketCommitments, fetchUnreceivedSequences } from './lcd'
import { findSendPacket, type FungibleTokenPacketData } from './txSearch'

export interface PendingPacket {
  pair: ChannelPair
  sequence: bigint
  data: Uint8Array
  timeoutHeight: { revisionNumber: bigint; revisionHeight: bigint }
  timeoutTimestamp: bigint
  transfer: FungibleTokenPacketData | null
  sendHeight: number
  sendTxHash: string
  sendTimeMs: number
  /** reconstructed packet hashes to the on-chain commitment */
  commitmentOk: boolean
}

function be8(n: bigint): Uint8Array {
  const out = new Uint8Array(8)
  new DataView(out.buffer).setBigUint64(0, n)
  return out
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

/**
 * ICS-24 packet commitment:
 * sha256(timeoutTimestamp ‖ timeoutHeight.revision ‖ timeoutHeight.height ‖ sha256(data))
 */
export function verifyCommitment(
  packet: Pick<PendingPacket, 'data' | 'timeoutHeight' | 'timeoutTimestamp'>,
  commitment: Uint8Array,
): boolean {
  const dataHash = sha256(packet.data)
  const buf = new Uint8Array(24 + dataHash.length)
  buf.set(be8(packet.timeoutTimestamp), 0)
  buf.set(be8(packet.timeoutHeight.revisionNumber), 8)
  buf.set(be8(packet.timeoutHeight.revisionHeight), 16)
  buf.set(dataHash, 24)
  return bytesEqual(sha256(buf), commitment)
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i])
    }
  })
  await Promise.all(workers)
  return results
}

/**
 * Full discovery pipeline for one direction:
 * source commitments → destination unreceived filter → tx-event reconstruction.
 */
export async function fetchPendingPackets(pair: ChannelPair, cap = 25): Promise<PendingPacket[]> {
  const commitments = await fetchPacketCommitments(pair.src, pair.srcChannel)
  if (commitments.length === 0) return []

  const unreceived = await fetchUnreceivedSequences(
    pair.dst,
    pair.dstChannel,
    commitments.map((c) => c.sequence),
  )
  const targets = commitments
    .filter((c) => unreceived.has(c.sequence))
    .sort((a, b) => (a.sequence > b.sequence ? -1 : 1))
    .slice(0, cap)

  const packets = await mapLimit(targets, 5, async (c): Promise<PendingPacket | null> => {
    try {
      const info = await findSendPacket(pair.src, pair.srcChannel, c.sequence)
      return {
        pair,
        sequence: c.sequence,
        ...info,
        commitmentOk: verifyCommitment(info, c.commitment),
      }
    } catch {
      // tx index unavailable for this packet — skip the row rather than fail the direction
      return null
    }
  })
  return packets.filter((p): p is PendingPacket => p !== null)
}
