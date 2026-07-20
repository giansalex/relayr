import { useQueries } from '@tanstack/react-query'
import { CHAIN_CONFIGS } from '../config/chains'
import { fetchLatestBlock, type LatestBlock } from '../lib/lcd'
import type { Chain } from '../types'

const DEGRADED_LATENCY_MS = 600

interface ChainProbe extends LatestBlock {
  latencyMs: number
}

export interface ChainInfo {
  /** display chains with live RPC health + latency for RouteSelector */
  chains: Chain[]
  /** latest block per chain-id, for timeout math and the nav block height */
  blocks: Record<string, LatestBlock | undefined>
}

export function useChainInfo(): ChainInfo {
  const results = useQueries({
    queries: CHAIN_CONFIGS.map((c) => ({
      queryKey: ['chainInfo', c.chainId],
      queryFn: async (): Promise<ChainProbe> => {
        const start = performance.now()
        const block = await fetchLatestBlock(c.chainId)
        return { ...block, latencyMs: Math.round(performance.now() - start) }
      },
      refetchInterval: 6_000,
    })),
  })

  const chains = CHAIN_CONFIGS.map((c, i): Chain => {
    const probe = results[i].data
    const degraded = results[i].isError || (probe !== undefined && probe.latencyMs > DEGRADED_LATENCY_MS)
    return {
      id: c.chainId,
      name: c.name,
      short: c.short,
      letter: c.letter,
      color: c.color,
      rpc: degraded ? 'degraded' : 'healthy',
      latency: probe ? `${probe.latencyMs}ms` : '…',
    }
  })
  const blocks = Object.fromEntries(CHAIN_CONFIGS.map((c, i) => [c.chainId, results[i].data]))
  return { chains, blocks }
}
