import { SigningStargateClient, StargateClient, GasPrice } from '@cosmjs/stargate'
import type { OfflineSigner } from '@cosmjs/proto-signing'
import { connectComet, type CometClient } from '@cosmjs/tendermint-rpc'
import { chainConfig } from '../config/chains'

async function connectFirst<T>(urls: string[], connect: (url: string) => Promise<T>): Promise<T> {
  let lastError: unknown
  for (const url of urls) {
    try {
      return await connect(url)
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error('all RPC endpoints failed')
}

// Module-level promise caches: StrictMode's double effect run can never create duplicates.
const stargateClients = new Map<string, Promise<StargateClient>>()
const cometClients = new Map<string, Promise<CometClient>>()

export function getStargateClient(chainId: string): Promise<StargateClient> {
  let client = stargateClients.get(chainId)
  if (!client) {
    client = connectFirst(chainConfig(chainId).rpc, (url) => StargateClient.connect(url))
    client.catch(() => stargateClients.delete(chainId))
    stargateClients.set(chainId, client)
  }
  return client
}

export function getCometClient(chainId: string): Promise<CometClient> {
  let client = cometClients.get(chainId)
  if (!client) {
    client = connectFirst(chainConfig(chainId).rpc, (url) => connectComet(url))
    client.catch(() => cometClients.delete(chainId))
    cometClients.set(chainId, client)
  }
  return client
}

/**
 * Signing clients are created per relay and never cached, so a
 * keplr_keystorechange can never leave us signing with a stale account.
 * Caller must disconnect() when done.
 */
export function getSigningClient(chainId: string, signer: OfflineSigner): Promise<SigningStargateClient> {
  const config = chainConfig(chainId)
  return connectFirst(config.rpc, (url) =>
    SigningStargateClient.connectWithSigner(url, signer, {
      gasPrice: GasPrice.fromString(config.gasPrice),
    }),
  )
}
