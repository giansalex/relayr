import type { Chain, PacketStatus } from './types'
import { CHAIN_CONFIGS } from './config/chains'
import { channelBetween } from './config/channels'

/** Base display list; live RPC health/latency is layered on via useChainInfo. */
export const CHAINS: Chain[] = CHAIN_CONFIGS.map((c) => ({
  id: c.chainId,
  name: c.name,
  short: c.short,
  letter: c.letter,
  color: c.color,
  rpc: 'healthy',
  latency: '…',
}))

export interface StatusMeta {
  label: string
  color: string
  bg: string
  border: string
}

export const STATUS_META: Record<PacketStatus, StatusMeta> = {
  pending: { label: 'PENDING', color: '#E5B84B', bg: 'rgba(229,184,75,0.09)', border: 'rgba(229,184,75,0.3)' },
  stuck: { label: 'STUCK', color: '#F05D5D', bg: 'rgba(240,93,93,0.09)', border: 'rgba(240,93,93,0.3)' },
  timeout: { label: 'TIMING OUT', color: '#F0915D', bg: 'rgba(240,145,93,0.09)', border: 'rgba(240,145,93,0.3)' },
}

export function chainById(id: string): Chain {
  return CHAINS.find((c) => c.id === id) ?? CHAINS[0]
}

export function chainName(id: string): string {
  return CHAINS.find((c) => c.id === id)?.short ?? id
}

export function channelFor(src: string, dst: string): string | undefined {
  const pair = channelBetween(src, dst)
  return pair ? `${pair.srcChannel} → ${pair.dstChannel}` : undefined
}
