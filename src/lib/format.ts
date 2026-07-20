/** 'cosmos1qy3as08...x8f2' → 'cosmos1qy3…x8f2', matching the UI's address style */
export function truncAddress(addr: string): string {
  if (addr.length <= 15) return addr
  return `${addr.slice(0, 10)}…${addr.slice(-4)}`
}

/** 'F3A9C1D2…24B0' style truncation for tx hashes */
export function truncHash(hash: string): string {
  if (hash.length <= 11) return hash
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`
}

/** Format an integer base-unit amount ('125500000', 6) → '125.50' */
export function formatAmount(baseAmount: string, decimals: number): string {
  const digits = baseAmount.replace(/\D/g, '') || '0'
  if (decimals === 0) return BigInt(digits).toLocaleString('en-US')
  const padded = digits.padStart(decimals + 1, '0')
  const whole = BigInt(padded.slice(0, padded.length - decimals)).toLocaleString('en-US')
  const frac = padded
    .slice(-decimals)
    .replace(/0+$/, '')
    .slice(0, 6)
    .padEnd(2, '0')
  return `${whole}.${frac}`
}

interface DenomInfo {
  symbol: string
  decimals: number
}

const BASE_DENOMS: Record<string, DenomInfo> = {
  uatom: { symbol: 'ATOM', decimals: 6 },
  uosmo: { symbol: 'OSMO', decimals: 6 },
  ujuno: { symbol: 'JUNO', decimals: 6 },
}

/**
 * Resolve an ICS-20 packet denom to a display symbol. Packet data carries
 * trace paths ('transfer/channel-0/uatom'), never ibc/ hashes, so the last
 * path segment is the base denom.
 */
export function resolveDenom(icsDenom: string): DenomInfo {
  const base = icsDenom.split('/').pop() ?? icsDenom
  const known = BASE_DENOMS[base]
  if (known) return known
  const symbol = base.length > 10 ? `${base.slice(0, 8)}…` : base.toUpperCase()
  return { symbol, decimals: 0 }
}

export function formatAge(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, '0')}m`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

/** epoch ms → 'HH:MM:SS' local time, matching the history table style */
export function formatClock(timeMs: number): string {
  return new Date(timeMs).toLocaleTimeString('en-GB', { hour12: false })
}
