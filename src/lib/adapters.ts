import { chainConfig } from '../config/chains'
import { chainName } from '../data'
import type { StoredRelay } from '../stores/historyStore'
import type { Packet, PacketStatus } from '../types'
import type { LatestBlock } from './lcd'
import type { PendingPacket } from './packets'
import type { RelayKind, RelaySuccess } from './relay'
import { formatAge, formatAmount, resolveDenom, truncAddress } from './format'

const STUCK_AFTER_MS = 15 * 60 * 1000
const TIMEOUT_SOON_NS = 10n * 60n * 1_000_000_000n

export interface ClassifiedPacket {
  status: PacketStatus
  /** which message can move this packet forward */
  relayKind: RelayKind
}

/**
 * Status vs the DESTINATION chain's clock (falling back to wall clock):
 * elapsed → needs MsgTimeout; near-timeout or aging → warn; else pending.
 */
export function classifyPacket(
  p: PendingPacket,
  dstBlock: LatestBlock | undefined,
  nowMs: number,
): ClassifiedPacket {
  const dstTimeNs = BigInt(dstBlock?.timeMs ?? nowMs) * 1_000_000n
  const dstRevision = chainConfig(p.pair.dst).revisionNumber
  const heightElapsed =
    p.timeoutHeight.revisionHeight > 0n &&
    dstBlock !== undefined &&
    p.timeoutHeight.revisionNumber === dstRevision &&
    BigInt(dstBlock.height) >= p.timeoutHeight.revisionHeight
  const timeElapsed = p.timeoutTimestamp > 0n && dstTimeNs >= p.timeoutTimestamp
  if (heightElapsed || timeElapsed) return { status: 'timeout', relayKind: 'timeout' }

  const timeoutSoon = p.timeoutTimestamp > 0n && dstTimeNs >= p.timeoutTimestamp - TIMEOUT_SOON_NS
  if (timeoutSoon) return { status: 'timeout', relayKind: 'recv' }
  if (nowMs - p.sendTimeMs > STUCK_AFTER_MS) return { status: 'stuck', relayKind: 'recv' }
  return { status: 'pending', relayKind: 'recv' }
}

export function packetKey(p: PendingPacket): string {
  return `${p.pair.src}/${p.pair.srcChannel}/${p.sequence}`
}

export function toDisplayPacket(p: PendingPacket, status: PacketStatus, nowMs: number): Packet {
  const denom = resolveDenom(p.transfer?.denom ?? '')
  return {
    key: packetKey(p),
    seq: String(p.sequence),
    src: p.pair.src,
    dst: p.pair.dst,
    sender: p.transfer ? truncAddress(p.transfer.sender) : '—',
    receiver: p.transfer ? truncAddress(p.transfer.receiver) : '—',
    amount: p.transfer ? formatAmount(p.transfer.amount, denom.decimals) : '—',
    denom: denom.symbol,
    status,
    age: formatAge(nowMs - p.sendTimeMs),
  }
}

/** Rough pre-signing fee display for the modal; the real fee comes from simulation. */
export function estimateFeeDisplay(chainId: string, gas = 300_000): string {
  const config = chainConfig(chainId)
  const feeBase = Math.ceil(parseFloat(config.gasPrice) * gas)
  return `~${formatAmount(String(feeBase), config.decimals)} ${config.displayDenom} · simulated at signing`
}

export function buildStoredRelay(
  p: PendingPacket,
  result: RelaySuccess,
  durationMs: number,
): StoredRelay {
  const denom = resolveDenom(p.transfer?.denom ?? '')
  const slug = chainConfig(result.broadcastChainId).mintscanSlug
  return {
    hash: result.txHash,
    sequence: String(p.sequence),
    route: `${chainName(p.pair.src)} → ${chainName(p.pair.dst)}`,
    amount: p.transfer ? `${formatAmount(p.transfer.amount, denom.decimals)} ${denom.symbol}` : '—',
    gasFee: result.gasFee,
    timeMs: Date.now(),
    durationMs,
    link: `https://www.mintscan.io/${slug}/tx/${result.txHash}`,
  }
}
