import type { ChangeEvent } from 'react'
import { CHAINS, chainName, channelFor } from '../data'
import type { ChannelPair } from '../config/channels'
import { useClientStatus } from '../hooks/useClientStatus'
import { useUpdateClientMutation } from '../hooks/useUpdateClientMutation'
import { useWalletStore } from '../stores/walletStore'
import type { Chain } from '../types'

interface RouteSelectorProps {
  src: string
  dst: string
  onSrcChange: (id: string) => void
  onDstChange: (id: string) => void
  /** display chains with live RPC health; falls back to the static list */
  chains?: Chain[]
  /** the selected route's channel pair; undefined when there is no direct channel */
  pair?: ChannelPair
}

function rpcColor(chain: Chain): string {
  return chain.rpc === 'healthy' ? '#4BD08B' : '#E5B84B'
}

function clientColor(status: string | undefined): string {
  if (status === 'Active') return '#4BD08B'
  if (status === 'Expired' || status === 'Frozen') return '#F05D5D'
  return '#E5B84B'
}

interface ChainPickerProps {
  label: string
  value: string
  chains: Chain[]
  /** chain selected on the opposite side — hidden here so src and dst can never match */
  exclude: string
  onChange: (id: string) => void
  updating: boolean
  updateDisabled: boolean
  updateTitle: string
  onUpdateClient: () => void
}

function ChainPicker({
  label,
  value,
  chains,
  exclude,
  onChange,
  updating,
  updateDisabled,
  updateTitle,
  onUpdateClient,
}: ChainPickerProps) {
  const chain = chains.find((c) => c.id === value) ?? chains[0]
  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)
  return (
    <div className="chain-picker">
      <div className="chain-badge" style={{ background: chain.color }}>
        {chain.letter}
      </div>
      <div className="chain-field">
        <label className="field-label">{label}</label>
        <select className="select" value={value} onChange={handleChange}>
          {chains
            .filter((c) => c.id !== exclude)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.id}
              </option>
            ))}
        </select>
      </div>
      <button
        className="btn-update-client"
        title={updateTitle}
        disabled={updateDisabled}
        onClick={onUpdateClient}
      >
        {updating ? (
          <svg width="13" height="13" viewBox="0 0 32 32" className="spinner">
            <circle cx="16" cy="16" r="2.6" fill="currentColor" />
            <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        ) : (
          '↻'
        )}
      </button>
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

interface ClientRowProps {
  label: string
  status: string | undefined
  clientId: string | undefined
}

function ClientRow({ label, status, clientId }: ClientRowProps) {
  const color = clientColor(status)
  return (
    <div className="info-row">
      <span className="info-label">
        {label}
        {clientId && <span className="client-id"> ({clientId})</span>}
      </span>
      <span className="rpc-status" style={{ color }}>
        <span className="rpc-dot" style={{ background: color }} />
        {(status ?? '…').toUpperCase()}
      </span>
    </div>
  )
}

export function RouteSelector({ src, dst, onSrcChange, onDstChange, chains = CHAINS, pair }: RouteSelectorProps) {
  const byId = (id: string) => chains.find((c) => c.id === id) ?? chains[0]
  const connected = useWalletStore((s) => s.status) === 'connected'
  const clientStatus = useClientStatus(pair)
  // one mutation per side so each button has its own pending state
  const srcUpdate = useUpdateClientMutation()
  const dstUpdate = useUpdateClientMutation()

  const updateTitle = (host: string, counterparty: string, status: string | undefined): string => {
    if (!pair) return 'no direct channel'
    if (!connected) return 'connect Keplr to update the client'
    if (status === 'Expired' || status === 'Frozen') return 'client expired — needs governance recovery'
    if (status !== 'Active') return 'client status unknown'
    return `update the light client of ${chainName(counterparty)} on ${chainName(host)}`
  }
  const updateDisabled = (status: string | undefined, pending: boolean) =>
    !connected || !pair || status !== 'Active' || pending

  return (
    <div className="route-row">
      <div className="panel route-card">
        <ChainPicker
          label="SOURCE CHAIN"
          value={src}
          chains={chains}
          exclude={dst}
          onChange={onSrcChange}
          updating={srcUpdate.isPending}
          updateDisabled={updateDisabled(clientStatus.src.status, srcUpdate.isPending)}
          updateTitle={updateTitle(src, dst, clientStatus.src.status)}
          onUpdateClient={() => {
            if (!pair) return
            srcUpdate.mutate({ hostChainId: pair.src, counterpartyChainId: pair.dst, hostChannelId: pair.srcChannel })
          }}
        />
        <span className="route-arrow">→</span>
        <ChainPicker
          label="DESTINATION CHAIN"
          value={dst}
          chains={chains}
          exclude={src}
          onChange={onDstChange}
          updating={dstUpdate.isPending}
          updateDisabled={updateDisabled(clientStatus.dst.status, dstUpdate.isPending)}
          updateTitle={updateTitle(dst, src, clientStatus.dst.status)}
          onUpdateClient={() => {
            if (!pair) return
            dstUpdate.mutate({ hostChainId: pair.dst, counterpartyChainId: pair.src, hostChannelId: pair.dstChannel })
          }}
        />
      </div>
      <div className="panel route-info">
        <div className="info-row">
          <span className="info-label">CHANNEL</span>
          <span className="info-value">{channelFor(src, dst) ?? 'no direct channel'}</span>
        </div>
        {pair && (
          <>
            <ClientRow label="SRC CLIENT" status={clientStatus.src.status} clientId={clientStatus.src.clientId} />
            <ClientRow label="DST CLIENT" status={clientStatus.dst.status} clientId={clientStatus.dst.clientId} />
          </>
        )}
        <RpcRow label="SRC RPC" chain={byId(src)} />
        <RpcRow label="DST RPC" chain={byId(dst)} />
      </div>
    </div>
  )
}
