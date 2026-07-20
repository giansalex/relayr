import type { ChangeEvent } from 'react'
import { CHAINS, chainById, channelFor } from '../data'
import type { Chain } from '../types'

interface RouteSelectorProps {
  src: string
  dst: string
  onSrcChange: (id: string) => void
  onDstChange: (id: string) => void
}

function rpcColor(chain: Chain): string {
  return chain.rpc === 'healthy' ? '#4BD08B' : '#E5B84B'
}

interface ChainPickerProps {
  label: string
  value: string
  onChange: (id: string) => void
}

function ChainPicker({ label, value, onChange }: ChainPickerProps) {
  const chain = chainById(value)
  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)
  return (
    <div className="chain-picker">
      <div className="chain-badge" style={{ background: chain.color }}>
        {chain.letter}
      </div>
      <div className="chain-field">
        <label className="field-label">{label}</label>
        <select className="select" value={value} onChange={handleChange}>
          {CHAINS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.id}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

interface RpcRowProps {
  label: string
  chain: Chain
}

function RpcRow({ label, chain }: RpcRowProps) {
  const color = rpcColor(chain)
  return (
    <div className="info-row">
      <span className="info-label">{label}</span>
      <span className="rpc-status" style={{ color }}>
        <span className="rpc-dot" style={{ background: color }} />
        {chain.rpc.toUpperCase()} · {chain.latency}
      </span>
    </div>
  )
}

export function RouteSelector({ src, dst, onSrcChange, onDstChange }: RouteSelectorProps) {
  const srcChain = chainById(src)
  const dstChain = chainById(dst)
  return (
    <div className="route-row">
      <div className="panel route-card">
        <ChainPicker label="SOURCE CHAIN" value={src} onChange={onSrcChange} />
        <span className="route-arrow">→</span>
        <ChainPicker label="DESTINATION CHAIN" value={dst} onChange={onDstChange} />
      </div>
      <div className="panel route-info">
        <div className="info-row">
          <span className="info-label">CHANNEL</span>
          <span className="info-value">{channelFor(src, dst) ?? 'no direct channel'}</span>
        </div>
        <RpcRow label="SRC RPC" chain={srcChain} />
        <RpcRow label="DST RPC" chain={dstChain} />
      </div>
    </div>
  )
}
