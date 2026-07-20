import type { Toast } from '../types'
import { KeplrNotInstalledError } from './keplr'
import { TxIndexError } from './txSearch'

export type RelayErrorCode =
  | 'user-rejected'
  | 'already-relayed'
  | 'timeout-elapsed'
  | 'timeout-not-reached'
  | 'stale-client'
  | 'client-expired'
  | 'out-of-gas'
  | 'insufficient-funds'
  | 'tx-index-missing'
  | 'amino-only'
  | 'bad-packet'
  | 'unknown'

export class RelayError extends Error {
  constructor(
    readonly code: RelayErrorCode,
    message: string,
  ) {
    super(message)
  }
}

/** Sniff a RelayErrorCode out of a raw cosmjs/Keplr/ABCI error. */
export function classifyError(err: unknown): RelayErrorCode {
  if (err instanceof RelayError) return err.code
  if (err instanceof KeplrNotInstalledError) return 'unknown'
  if (err instanceof TxIndexError) return 'tx-index-missing'
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase()
  if (msg.includes('request rejected')) return 'user-rejected'
  if (msg.includes('amino')) return 'amino-only'
  if (msg.includes('packet timeout') || msg.includes('timeout elapsed')) return 'timeout-elapsed'
  if (msg.includes('timeout has not been reached') || msg.includes('timeout not reached')) return 'timeout-not-reached'
  if (
    msg.includes('invalid proof') ||
    msg.includes('commitment verification') ||
    msg.includes('consensus state not found')
  ) {
    return 'stale-client'
  }
  if (msg.includes('is not active') || msg.includes('client is expired') || msg.includes('frozen')) return 'client-expired'
  if (msg.includes('out of gas')) return 'out-of-gas'
  if (msg.includes('insufficient fund') || msg.includes('insufficient fee')) return 'insufficient-funds'
  return 'unknown'
}

const ERROR_TOASTS: Record<RelayErrorCode, Omit<Toast, 'id' | 'detail'>> = {
  'user-rejected': { kind: 'warning', icon: '!', title: 'Signature rejected' },
  'already-relayed': { kind: 'warning', icon: '≈', title: 'Already relayed' },
  'timeout-elapsed': { kind: 'warning', icon: '⏱', title: 'Timeout expired' },
  'timeout-not-reached': { kind: 'warning', icon: '⏱', title: 'Not yet expired' },
  'stale-client': { kind: 'warning', icon: '!', title: 'Light client behind' },
  'client-expired': { kind: 'error', icon: '✕', title: 'Light client expired' },
  'out-of-gas': { kind: 'error', icon: '✕', title: 'Out of gas' },
  'insufficient-funds': { kind: 'error', icon: '✕', title: 'Insufficient fee funds' },
  'tx-index-missing': { kind: 'error', icon: '✕', title: 'Tx index unavailable' },
  'amino-only': { kind: 'error', icon: '✕', title: 'Account cannot relay' },
  'bad-packet': { kind: 'error', icon: '✕', title: 'Packet mismatch' },
  unknown: { kind: 'error', icon: '✕', title: 'Relay failed' },
}

const ERROR_DETAILS: Partial<Record<RelayErrorCode, string>> = {
  'user-rejected': 'signing was cancelled in Keplr — the packet is untouched',
  'already-relayed': 'another relayer delivered this packet — the transfer is complete',
  'timeout-elapsed': 'this packet can no longer be delivered — relay the timeout to refund the sender',
  'timeout-not-reached': 'the timeout has not elapsed on the destination chain yet',
  'stale-client': 'the light client has not seen this packet yet — retry in a moment',
  'client-expired': 'the channel light client is expired/frozen — needs governance recovery',
  'out-of-gas': 'execution ran out of gas even after retrying with a higher limit',
  'tx-index-missing': 'the RPC node has no tx index for this packet — try a different endpoint',
  'amino-only': 'this account (likely a Ledger) cannot sign IBC relay messages',
  'bad-packet': 'reconstructed packet does not hash to the on-chain commitment — refusing to broadcast',
}

/** Map any relay failure to a user-facing toast, never a raw error dump. */
export function toastForError(err: unknown): Omit<Toast, 'id'> {
  if (err instanceof KeplrNotInstalledError) {
    return { kind: 'warning', icon: '!', title: 'Keplr not found', detail: 'install the extension at keplr.app' }
  }
  const code = classifyError(err)
  const base = ERROR_TOASTS[code]
  const fallback = err instanceof Error ? firstLine(err.message) : 'unexpected error'
  return { ...base, detail: ERROR_DETAILS[code] ?? fallback }
}

function firstLine(message: string): string {
  const line = message.split('\n')[0]
  return line.length > 120 ? `${line.slice(0, 117)}…` : line
}
