import { OrbitLogo } from './OrbitLogo'

interface TopNavProps {
  connected: boolean
  connecting: boolean
  installNeeded?: boolean
  address?: string
  blockHeight?: string
  onConnect: () => void
  onDisconnect?: () => void
}

export function TopNav({
  connected,
  connecting,
  installNeeded = false,
  address,
  blockHeight,
  onConnect,
  onDisconnect,
}: TopNavProps) {
  return (
    <div className="topnav">
      <div className="brand">
        <OrbitLogo />
        <div className="brand-text">
          <span className="brand-name">RELAYR</span>
          <span className="brand-version">IBC RELAYER v0.4.2</span>
        </div>
      </div>
      <div className="spacer" />
      <div className="net-pill">
        <span className="dot dot-green dot-glow" />
        MAINNET · 3 CHAINS · BLOCK <span className="block">{blockHeight ?? '—'}</span>
      </div>
      {connected ? (
        <div
          className="wallet-chip"
          onClick={onDisconnect}
          title="disconnect"
          style={{ cursor: onDisconnect ? 'pointer' : undefined }}
        >
          <span className="dot dot-green" />
          {address ?? '—'}
          <span className="provider">KEPLR</span>
        </div>
      ) : (
        <button className="btn-connect" onClick={onConnect}>
          {connecting ? 'CONNECTING…' : installNeeded ? 'INSTALL KEPLR' : 'CONNECT KEPLR'}
        </button>
      )}
    </div>
  )
}
