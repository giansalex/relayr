import { useEffect } from 'react'
import { useWalletStore } from '../stores/walletStore'

/** Keplr account-switch handling + silent auto-reconnect on reload. */
export function useKeplrEvents(): void {
  useEffect(() => {
    const onKeystoreChange = () => {
      void useWalletStore.getState().refreshAddresses()
    }
    window.addEventListener('keplr_keystorechange', onKeystoreChange)
    return () => window.removeEventListener('keplr_keystorechange', onKeystoreChange)
  }, [])

  useEffect(() => {
    // the connect() status guard makes StrictMode's double invoke a no-op
    const { wasConnected, status, connect } = useWalletStore.getState()
    if (wasConnected && status === 'disconnected' && window.keplr) {
      void connect({ silent: true })
    }
  }, [])
}
