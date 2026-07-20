export type RpcHealth = 'healthy' | 'degraded'

export interface Chain {
  id: string
  name: string
  short: string
  letter: string
  color: string
  rpc: RpcHealth
  latency: string
}

export type PacketStatus = 'pending' | 'stuck' | 'timeout'

export type StatusFilter = 'all' | PacketStatus

export interface Packet {
  /** globally unique row key (`seq` alone can collide across channels) */
  key?: string
  seq: string
  src: string
  dst: string
  sender: string
  receiver: string
  amount: string
  denom: string
  status: PacketStatus
  age: string
}

export interface HistoryEntry {
  hash: string
  seq: string
  route: string
  amount: string
  gas: string
  time: string
  link: string
}

export type ToastKind = 'success' | 'warning' | 'error'

export interface Toast {
  id: number
  kind: ToastKind
  icon: string
  title: string
  detail: string
}

export interface Stat {
  label: string
  value: string
  trend: string
  valColor: string
  trendColor: string
}
