import { useQuery } from '@tanstack/react-query'
import type { ChannelPair } from '../config/channels'
import { fetchAwaitingAckCount } from '../lib/lcd'
import { fetchPendingPackets, type PendingPacket } from '../lib/packets'

export function usePendingPackets(
  pair: ChannelPair | undefined,
): { packets: PendingPacket[]; isLoading: boolean } {
  const { data, isPending } = useQuery({
    queryKey: ['pendingPackets', pair?.src, pair?.dst],
    queryFn: () => fetchPendingPackets(pair!),
    enabled: pair !== undefined,
    refetchInterval: 15_000,
    staleTime: 10_000,
  })
  return {
    // oldest first — stuck packets are what a relayer dashboard is for
    packets: (data ?? []).slice().sort((a, b) => a.sendTimeMs - b.sendTimeMs),
    isLoading: pair !== undefined && isPending,
  }
}

/** Packets delivered on this route but whose acks haven't cleared source commitments (display only). */
export function useAwaitingAckCount(pair: ChannelPair | undefined): number | undefined {
  const { data } = useQuery({
    queryKey: ['awaitingAcks', pair?.src, pair?.dst],
    queryFn: () =>
      fetchAwaitingAckCount(pair!.src, pair!.srcChannel, pair!.dst, pair!.dstChannel).catch(() => 0),
    enabled: pair !== undefined,
    refetchInterval: 60_000,
  })
  return data
}
