import { useMutation, useQueryClient } from '@tanstack/react-query'
import { buildStoredRelay } from '../lib/adapters'
import { RelayError, toastForError } from '../lib/errors'
import type { PendingPacket } from '../lib/packets'
import { relayRecvPacket, relayTimeout, type RelayKind, type RelaySuccess } from '../lib/relay'
import { truncHash } from '../lib/format'
import { useHistoryStore } from '../stores/historyStore'
import { pushToast } from '../stores/toastStore'
import { useWalletStore } from '../stores/walletStore'

export interface RelayVariables {
  packet: PendingPacket
  kind: RelayKind
}

interface RelayOutcome extends RelaySuccess {
  durationMs: number
}

export function useRelayMutation() {
  const queryClient = useQueryClient()

  const removeFromCache = (packet: PendingPacket) => {
    queryClient.setQueryData<PendingPacket[]>(
      ['pendingPackets', packet.pair.src, packet.pair.dst],
      (old) => old?.filter((p) => p.sequence !== packet.sequence),
    )
    void queryClient.invalidateQueries({
      queryKey: ['pendingPackets', packet.pair.src, packet.pair.dst],
    })
  }

  return useMutation({
    mutationFn: async ({ packet, kind }: RelayVariables): Promise<RelayOutcome> => {
      const chainId = kind === 'recv' ? packet.pair.dst : packet.pair.src
      const address = useWalletStore.getState().addresses[chainId]
      if (!address) {
        throw new RelayError('unknown', `no ${chainId} address available — reconnect Keplr`)
      }
      const started = Date.now()
      const result =
        kind === 'recv' ? await relayRecvPacket(packet, address) : await relayTimeout(packet, address)
      return { ...result, durationMs: Date.now() - started }
    },

    onSuccess: (result, { packet, kind }) => {
      removeFromCache(packet)
      if (result.kind === 'noop') {
        pushToast({
          kind: 'warning',
          icon: '≈',
          title: 'Already relayed',
          detail: `seq #${packet.sequence} was delivered by another relayer — small fee spent`,
        })
        return
      }
      useHistoryStore.getState().add(buildStoredRelay(packet, result, result.durationMs))
      pushToast({
        kind: 'success',
        icon: '✓',
        title: kind === 'recv' ? 'Packet relayed' : 'Timeout relayed — sender refunded',
        detail: `seq #${packet.sequence} · ${truncHash(result.txHash)} confirmed in block ${result.height.toLocaleString()}`,
      })
    },

    onError: (err, { packet }) => {
      // someone beat us to it — the row is gone either way
      if (err instanceof RelayError && err.code === 'already-relayed') removeFromCache(packet)
      pushToast(toastForError(err))
    },
  })
}
