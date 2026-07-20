import { fromHex } from '@cosmjs/encoding'
import { getStargateClient } from './clients'

export interface FungibleTokenPacketData {
  denom: string
  amount: string
  sender: string
  receiver: string
  memo?: string
}

export interface SendPacketInfo {
  /** raw ICS-20 packet data bytes, exactly as committed on-chain */
  data: Uint8Array
  transfer: FungibleTokenPacketData | null
  timeoutHeight: { revisionNumber: bigint; revisionHeight: bigint }
  /** nanoseconds since epoch; 0n = no timestamp timeout */
  timeoutTimestamp: bigint
  sendHeight: number
  sendTxHash: string
  sendTimeMs: number
}

export class TxIndexError extends Error {}

interface EventLike {
  type: string
  attributes: readonly { key: string; value: string }[]
}

function attr(event: EventLike, key: string): string | undefined {
  return event.attributes.find((a) => a.key === key)?.value
}

function parseTransfer(data: Uint8Array): FungibleTokenPacketData | null {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(data)) as FungibleTokenPacketData
    return typeof parsed.amount === 'string' && typeof parsed.denom === 'string' ? parsed : null
  } catch {
    return null
  }
}

// Packet data is immutable once sent — cache reconstructions forever.
const cache = new Map<string, Promise<SendPacketInfo>>()

/**
 * Reconstruct a packet from its send_packet tx event. Commitments on-chain are
 * only sha256 hashes, so the full packet (data, timeouts) must come from the
 * source chain's tx index.
 */
export function findSendPacket(
  srcChainId: string,
  srcChannel: string,
  sequence: bigint,
): Promise<SendPacketInfo> {
  const key = `${srcChainId}/${srcChannel}/${sequence}`
  let result = cache.get(key)
  if (!result) {
    result = searchSendPacket(srcChainId, srcChannel, sequence)
    result.catch(() => cache.delete(key))
    cache.set(key, result)
  }
  return result
}

async function searchSendPacket(
  srcChainId: string,
  srcChannel: string,
  sequence: bigint,
): Promise<SendPacketInfo> {
  const client = await getStargateClient(srcChainId)
  const txs = await client.searchTx(
    `send_packet.packet_src_channel='${srcChannel}' AND send_packet.packet_sequence=${sequence}`,
  )
  for (const tx of txs) {
    for (const event of tx.events) {
      if (event.type !== 'send_packet') continue
      if (attr(event, 'packet_sequence') !== String(sequence)) continue
      if (attr(event, 'packet_src_channel') !== srcChannel) continue

      // ibc-go v8+ emits packet_data_hex; older nodes emit packet_data as raw JSON
      const dataHex = attr(event, 'packet_data_hex')
      const dataJson = attr(event, 'packet_data')
      const data = dataHex ? fromHex(dataHex) : dataJson ? new TextEncoder().encode(dataJson) : undefined
      if (!data) continue

      const [thRevision = '0', thHeight = '0'] = (attr(event, 'packet_timeout_height') ?? '0-0').split('-')
      const block = await client.getBlock(tx.height)
      return {
        data,
        transfer: parseTransfer(data),
        timeoutHeight: { revisionNumber: BigInt(thRevision), revisionHeight: BigInt(thHeight) },
        timeoutTimestamp: BigInt(attr(event, 'packet_timeout_timestamp') ?? '0'),
        sendHeight: tx.height,
        sendTxHash: tx.hash,
        sendTimeMs: new Date(block.header.time).getTime(),
      }
    }
  }
  throw new TxIndexError(
    `send_packet tx for ${srcChannel} seq ${sequence} not found on ${srcChainId} — RPC may have tx indexing disabled or pruned`,
  )
}
