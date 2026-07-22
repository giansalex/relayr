import { useQueries } from '@tanstack/react-query'
import type { ChannelPair } from '../config/channels'
import { fetchClientInfo } from '../lib/clientstate'

export interface ClientSideStatus {
  /** 'Active' | 'Expired' | 'Frozen' | 'Unknown' (LCD error); undefined while loading */
  status: string | undefined
  /** e.g. '07-tendermint-259'; undefined until resolved */
  clientId: string | undefined
}

export interface ClientStatus {
  /** client ON the source chain tracking the destination — the timeout path */
  src: ClientSideStatus
  /** client ON the destination chain tracking the source — the recv path */
  dst: ClientSideStatus
}

export function useClientStatus(pair: ChannelPair | undefined): ClientStatus {
  const sides = pair
    ? [
        { host: pair.src, channel: pair.srcChannel },
        { host: pair.dst, channel: pair.dstChannel },
      ]
    : []

  const results = useQueries({
    queries: sides.map((s) => ({
      // keyed by the physical client (host + channel) so both route directions share the cache
      queryKey: ['clientStatus', s.host, s.channel],
      queryFn: () => fetchClientInfo(s.host, s.channel),
      refetchInterval: 600_000,
      staleTime: 150_000,
    })),
  })

  const side = (i: number): ClientSideStatus => ({
    status: results[i]?.data?.status ?? (results[i]?.isError ? 'Unknown' : undefined),
    clientId: results[i]?.data?.clientId,
  })
  return { src: side(0), dst: side(1) }
}
