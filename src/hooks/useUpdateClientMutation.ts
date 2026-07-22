import { useMutation, useQueryClient } from '@tanstack/react-query'
import { chainName } from '../data'
import { RelayError, toastForError } from '../lib/errors'
import { relayUpdateClient } from '../lib/relay'
import { truncHash } from '../lib/format'
import { pushToast } from '../stores/toastStore'
import { useWalletStore } from '../stores/walletStore'

export interface UpdateClientVariables {
  /** chain the client lives on — where the tx is broadcast */
  hostChainId: string
  /** chain the client tracks — where the header is built from */
  counterpartyChainId: string
  /** channel id on the host chain, used to resolve the client */
  hostChannelId: string
}

export function useUpdateClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ hostChainId, counterpartyChainId, hostChannelId }: UpdateClientVariables) => {
      const address = useWalletStore.getState().addresses[hostChainId]
      if (!address) {
        throw new RelayError('unknown', `no ${hostChainId} address available — reconnect Keplr`)
      }
      return relayUpdateClient(hostChainId, counterpartyChainId, hostChannelId, address)
    },

    onSuccess: (result, { hostChainId, hostChannelId }) => {
      void queryClient.invalidateQueries({ queryKey: ['clientStatus', hostChainId, hostChannelId] })
      if (result.kind === 'noop') {
        pushToast({
          kind: 'warning',
          icon: '≈',
          title: 'Client already current',
          detail: `no update needed — small fee spent · ${truncHash(result.txHash)}`,
        })
        return
      }
      pushToast({
        kind: 'success',
        icon: '✓',
        title: 'Client updated',
        detail: `${chainName(hostChainId)} · ${truncHash(result.txHash)} confirmed in block ${result.height.toLocaleString()} · ${result.gasFee}`,
      })
    },

    onError: (err) => pushToast(toastForError(err)),
  })
}
