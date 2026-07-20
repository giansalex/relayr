import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CHAIN_IDS } from '../config/chains'
import { KeplrNotInstalledError, enableChains, getAddresses, setKeplrDefaults } from '../lib/keplr'
import { truncAddress } from '../lib/format'
import { pushToast } from './toastStore'

export type WalletStatus = 'disconnected' | 'connecting' | 'connected' | 'not-installed'

interface WalletState {
  status: WalletStatus
  /** bech32 address per chain-id */
  addresses: Record<string, string>
  /** persisted flag enabling silent auto-reconnect on reload */
  wasConnected: boolean
  connect: (opts?: { silent?: boolean }) => Promise<void>
  disconnect: () => void
  refreshAddresses: () => Promise<void>
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set, get) => ({
      status: 'disconnected',
      addresses: {},
      wasConnected: false,

      connect: async ({ silent = false } = {}) => {
        const { status } = get()
        if (status === 'connecting' || status === 'connected') return
        set({ status: 'connecting' })
        try {
          setKeplrDefaults()
          await enableChains()
          const addresses = await getAddresses()
          set({ status: 'connected', addresses, wasConnected: true })
          if (!silent) {
            pushToast({
              kind: 'success',
              icon: '✓',
              title: 'Keplr connected',
              detail: `${truncAddress(addresses['cosmoshub-4'] ?? '')} · ${CHAIN_IDS.length} chains authorized`,
            })
          }
        } catch (err) {
          if (err instanceof KeplrNotInstalledError) {
            set({ status: 'not-installed', wasConnected: false })
            if (!silent) {
              pushToast({
                kind: 'warning',
                icon: '!',
                title: 'Keplr not found',
                detail: 'install the extension at keplr.app, then reload',
              })
            }
          } else {
            set({ status: 'disconnected', wasConnected: false })
            if (!silent) {
              pushToast({
                kind: 'warning',
                icon: '!',
                title: 'Connection cancelled',
                detail: err instanceof Error ? err.message : 'Keplr request was rejected',
              })
            }
          }
        }
      },

      disconnect: () => set({ status: 'disconnected', addresses: {}, wasConnected: false }),

      refreshAddresses: async () => {
        if (get().status !== 'connected') return
        try {
          set({ addresses: await getAddresses() })
        } catch {
          get().disconnect()
        }
      },
    }),
    {
      name: 'relayr-wallet',
      // addresses go stale across keystore changes while the tab is closed — never persist them
      partialize: (s) => ({ wasConnected: s.wasConnected }),
    },
  ),
)
