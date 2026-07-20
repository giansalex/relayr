import type { Chain, HistoryEntry, Packet, PacketStatus } from './types'

export const CHAINS: Chain[] = [
  { id: 'cosmoshub-4', name: 'Cosmos Hub', short: 'Hub', letter: 'AT', color: '#5E12A0', rpc: 'healthy', latency: '142ms' },
  { id: 'osmosis-1', name: 'Osmosis', short: 'Osmosis', letter: 'OS', color: '#8B41F0', rpc: 'healthy', latency: '96ms' },
  { id: 'juno-1', name: 'Juno', short: 'Juno', letter: 'JU', color: '#3A2E58', rpc: 'degraded', latency: '840ms' },
]

export const CHANNELS: Record<string, string> = {
  'cosmoshub-4|osmosis-1': 'channel-141 → channel-0',
  'osmosis-1|cosmoshub-4': 'channel-0 → channel-141',
  'cosmoshub-4|juno-1': 'channel-207 → channel-1',
  'juno-1|cosmoshub-4': 'channel-1 → channel-207',
  'osmosis-1|juno-1': 'channel-42 → channel-0',
  'juno-1|osmosis-1': 'channel-0 → channel-42',
}

export const INITIAL_PACKETS: Packet[] = [
  { seq: '84213', src: 'cosmoshub-4', dst: 'osmosis-1', sender: 'cosmos1qy3…x8f2', receiver: 'osmo1h7kw…p9d4', amount: '125.50', denom: 'ATOM', status: 'pending', age: '2m' },
  { seq: '84209', src: 'cosmoshub-4', dst: 'osmosis-1', sender: 'cosmos1m2vt…z6q8', receiver: 'osmo1qy352…k4n7', amount: '12.00', denom: 'ATOM', status: 'stuck', age: '3h 12m' },
  { seq: '55102', src: 'osmosis-1', dst: 'cosmoshub-4', sender: 'osmo1h7kw…p9d4', receiver: 'cosmos1qy3…x8f2', amount: '2,400.00', denom: 'OSMO', status: 'pending', age: '45s' },
  { seq: '55097', src: 'osmosis-1', dst: 'juno-1', sender: 'osmo1x9dl…w2m3', receiver: 'juno1f8sn…r5t1', amount: '180.00', denom: 'OSMO', status: 'timeout', age: '9m' },
  { seq: '12088', src: 'juno-1', dst: 'osmosis-1', sender: 'juno1m2vc…z6q8', receiver: 'osmo1qy35…k4n7', amount: '750.00', denom: 'JUNO', status: 'stuck', age: '6h 04m', fails: true },
  { seq: '84198', src: 'cosmoshub-4', dst: 'juno-1', sender: 'cosmos1a8kf…m3p1', receiver: 'juno1w7xd…c9v2', amount: '8.20', denom: 'ATOM', status: 'pending', age: '4m' },
  { seq: '55090', src: 'osmosis-1', dst: 'cosmoshub-4', sender: 'osmo1t4bn…j8h6', receiver: 'cosmos1p3wm…d7f9', amount: '96.00', denom: 'OSMO', status: 'pending', age: '1m' },
  { seq: '12085', src: 'juno-1', dst: 'cosmoshub-4', sender: 'juno1k9rp…x4s2', receiver: 'cosmos1v6qt…n2b8', amount: '12,000.00', denom: 'JUNO', status: 'timeout', age: '11m' },
]

export const INITIAL_HISTORY: HistoryEntry[] = [
  { hash: 'F3A9C1…D24B', seq: '84195', route: 'Hub → Osmosis', amount: '54.00 ATOM', gas: '0.0041 ATOM', time: '14:22:08', link: 'https://www.mintscan.io/cosmos' },
  { hash: '8B02EE…91C7', seq: '55081', route: 'Osmosis → Hub', amount: '310.00 OSMO', gas: '0.0092 OSMO', time: '13:58:41', link: 'https://www.mintscan.io/osmosis' },
  { hash: 'C77D10…4AF3', seq: '12079', route: 'Juno → Osmosis', amount: '1,250.00 JUNO', gas: '0.0210 JUNO', time: '13:31:17', link: 'https://www.mintscan.io/juno' },
  { hash: '19E4B8…6D02', seq: '84188', route: 'Hub → Juno', amount: '7.75 ATOM', gas: '0.0038 ATOM', time: '12:47:55', link: 'https://www.mintscan.io/cosmos' },
  { hash: 'A40F27…B3E9', seq: '55068', route: 'Osmosis → Hub', amount: '88.40 OSMO', gas: '0.0087 OSMO', time: '11:03:29', link: 'https://www.mintscan.io/osmosis' },
]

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
  return CHANNELS[`${src}|${dst}`]
}
