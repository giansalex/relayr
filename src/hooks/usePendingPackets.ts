import { useQueries, useQuery } from '@tanstack/react-query'
import { ALL_DIRECTIONS } from '../config/channels'
import { fetchAwaitingAckCount } from '../lib/lcd'
import { fetchPendingPackets, type PendingPacket } from '../lib/packets'

export function usePendingPackets(): { packets: PendingPacket[]; isLoading: boolean } {
  const results = useQueries({
    queries: ALL_DIRECTIONS.map((pair) => ({
      queryKey: ['pendingPackets', pair.src, pair.dst],
      queryFn: () => fetchPendingPackets(pair),
      refetchInterval: 15_000,
      staleTime: 10_000,
    })),
  })
  return {
    // oldest first — stuck packets are what a relayer dashboard is for
    packets: results.flatMap((r) => r.data ?? []).sort((a, b) => a.sendTimeMs - b.sendTimeMs),
    isLoading: results.every((r) => r.isPending),
  }
}

/** Total packets delivered but whose acks haven't cleared source commitments (display only). */
export function useAwaitingAckCount(): number | undefined {
  const { data } = useQuery({
    queryKey: ['awaitingAcks'],
    queryFn: async () => {
      const counts = await Promise.all(
        ALL_DIRECTIONS.map((p) =>
          fetchAwaitingAckCount(p.src, p.srcChannel, p.dst, p.dstChannel).catch(() => 0),
        ),
      )
      return counts.reduce((a, b) => a + b, 0)
    },
    refetchInterval: 60_000,
  })
  return data
}
