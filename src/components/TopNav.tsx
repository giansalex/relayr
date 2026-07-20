import { OrbitLogo } from './OrbitLogo'

interface TopNavProps {
  connected: boolean
  connecting: boolean
  onConnect: () => void
}

export function TopNav({ connected, connecting, onConnect }: TopNavProps) {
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
        MAINNET · 3 CHAINS · BLOCK <span className="block">21,884,102</span>
      </div>
      {connected ? (
        <div className="wallet-chip">
          <span className="dot dot-green" />
          cosmos1qy3…x8f2
          <span className="provider">KEPLR</span>
        </div>
      ) : (
        <button className="btn-connect" onClick={onConnect}>
          {connecting ? 'CONNECTING…' : 'CONNECT KEPLR'}
        </button>
      )}
    </div>
  )
}
