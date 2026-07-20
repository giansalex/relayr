import { isOfflineDirectSigner, type OfflineSigner } from '@cosmjs/proto-signing'
import type { Keplr, Window as KeplrWindow } from '@keplr-wallet/types'
import { CHAIN_IDS } from '../config/chains'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Window extends KeplrWindow {}
}

export class KeplrNotInstalledError extends Error {
  constructor() {
    super('Keplr extension not detected')
  }
}

export function getKeplr(): Keplr {
  const keplr = window.keplr
  if (!keplr) throw new KeplrNotInstalledError()
  return keplr
}

/** One approval popup covering all supported chains. */
export async function enableChains(): Promise<void> {
  await getKeplr().enable(CHAIN_IDS)
}

export async function getAddresses(): Promise<Record<string, string>> {
  const keplr = getKeplr()
  const entries = await Promise.all(
    CHAIN_IDS.map(async (id) => {
      const key = await keplr.getKey(id)
      return [id, key.bech32Address] as const
    }),
  )
  return Object.fromEntries(entries)
}

/**
 * IBC core messages have no amino converters, so relaying requires a
 * direct-capable signer. Ledger accounts are amino-only and cannot relay.
 */
export async function getDirectSigner(chainId: string): Promise<OfflineSigner> {
  getKeplr()
  const signer = (await window.getOfflineSignerAuto!(chainId)) as unknown as OfflineSigner
  if (!isOfflineDirectSigner(signer)) {
    throw new Error(
      'this account only supports amino signing (Ledger?) — IBC relay messages require direct signing',
    )
  }
  return signer
}

/** Keep our simulated fee instead of letting Keplr override it. */
export function setKeplrDefaults(): void {
  if (window.keplr) {
    window.keplr.defaultOptions = { sign: { preferNoSetFee: true } }
  }
}
