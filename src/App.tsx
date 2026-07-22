import { useState } from 'react'
import { ALL_DIRECTIONS, channelBetween } from './config/channels'
import { chainName, channelFor } from './data'
import type { Packet, Stat, StatusFilter } from './types'
import { TopNav } from './components/TopNav'
import { RouteSelector } from './components/RouteSelector'
import { StatsRow } from './components/StatsRow'
import { PendingTransfers } from './components/PendingTransfers'
import { RelayHistory } from './components/RelayHistory'
import { RelayModal } from './components/RelayModal'
import { Toasts } from './components/Toasts'
import { useChainInfo } from './hooks/useChainInfo'
import { useKeplrEvents } from './hooks/useKeplrEvents'
import { useAwaitingAckCount, usePendingPackets } from './hooks/usePendingPackets'
import { useRelayMutation } from './hooks/useRelayMutation'
import { classifyPacket, estimateFeeDisplay, toDisplayPacket } from './lib/adapters'
import { RelayError } from './lib/errors'
import { formatClock, truncAddress, truncHash } from './lib/format'
import type { PendingPacket } from './lib/packets'
import type { RelayKind } from './lib/relay'
import { useHistoryStore } from './stores/historyStore'
import { pushToast, useToastStore } from './stores/toastStore'
import { useWalletStore } from './stores/walletStore'

export interface AppProps {
  /** CRT scanline overlay texture */
  scanlines?: boolean
}

interface PacketEntry {
  display: Packet
  domain: PendingPacket
  relayKind: RelayKind
}

const DAY_MS = 86_400_000

export default function App({ scanlines = true }: AppProps) {
  const [src, setSrc] = useState('cosmoshub-4')
  const [dst, setDst] = useState('osmosis-1')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [mineOnly, setMineOnly] = useState(true)
  const [search, setSearch] = useState('')
  const [historyOpen, setHistoryOpen] = useState(true)
  const [modal, setModal] = useState<PacketEntry | null>(null)

  useKeplrEvents()
  const walletStatus = useWalletStore((s) => s.status)
  const addresses = useWalletStore((s) => s.addresses)
  const connect = useWalletStore((s) => s.connect)
  const disconnect = useWalletStore((s) => s.disconnect)
  const toasts = useToastStore((s) => s.toasts)
  const historyEntries = useHistoryStore((s) => s.entries)
  const pair = channelBetween(src, dst)
  const { packets: domainPackets, isLoading } = usePendingPackets(pair)
  const { chains, blocks } = useChainInfo()
  const awaitingAcks = useAwaitingAckCount(pair)
  const relay = useRelayMutation()

  const connected = walletStatus === 'connected'
  const nowMs = Date.now()

  const entries: PacketEntry[] = domainPackets.map((p) => {
    const { status, relayKind } = classifyPacket(p, blocks[p.pair.dst], nowMs)
    return { display: toDisplayPacket(p, status, nowMs), domain: p, relayKind }
  })

  const connectWallet = () => {
    if (walletStatus === 'not-installed') {
      window.open('https://www.keplr.app/download', '_blank', 'noopener')
      return
    }
    void connect()
  }

  const openRelay = (packet: Packet) => {
    if (!connected) {
      pushToast({
        kind: 'warning',
        icon: '!',
        title: 'Wallet not connected',
        detail: 'connect Keplr to sign relay transactions',
      })
      return
    }
    const entry = entries.find((e) => e.display.key === packet.key)
    if (entry) setModal(entry)
  }

  const closeModal = () => {
    if (!relay.isPending) setModal(null)
  }

  const signRelay = () => {
    if (!modal || relay.isPending) return
    relay.mutate(
      { packet: modal.domain, kind: modal.relayKind },
      {
        onSuccess: () => setModal(null),
        onError: (err) => {
          // keep the modal open only when the user cancelled in Keplr
          if (!(err instanceof RelayError && err.code === 'user-rejected')) setModal(null)
        },
      },
    )
  }

  // display addresses are truncated, so match against the full domain addresses
  const mine = (e: PacketEntry) =>
    e.domain.transfer !== null &&
    (e.domain.transfer.sender === addresses[e.domain.pair.src] ||
      e.domain.transfer.receiver === addresses[e.domain.pair.dst])

  const q = search.trim().toLowerCase()
  const filtered = entries
    .filter((e) => !mineOnly || !connected || mine(e))
    .map((e) => e.display)
    .filter(
      (p) =>
        (statusFilter === 'all' || p.status === statusFilter) &&
        (!q ||
          p.seq.includes(q) ||
          p.sender.toLowerCase().includes(q) ||
          p.receiver.toLowerCase().includes(q) ||
          p.denom.toLowerCase().includes(q)),
    )

  const pendingCount = entries.filter((e) => e.display.status === 'pending').length
  const stuckCount = entries.length - pendingCount
  const relayed24h = historyEntries.filter((e) => e.timeMs > nowMs - DAY_MS).length
  const measured = historyEntries.filter((e) => e.durationMs > 0)
  const avgRelay = measured.length
    ? `${(measured.reduce((sum, e) => sum + e.durationMs, 0) / measured.length / 1000).toFixed(1)}s`
    : '—'

  const stats: Stat[] = [
    { label: 'PENDING PACKETS', value: String(pendingCount), trend: 'live · 15s poll', valColor: '#E9E5F2', trendColor: '#E5B84B' },
    { label: 'RELAYED · 24H', value: relayed24h.toLocaleString(), trend: 'via this wallet', valColor: '#E9E5F2', trendColor: '#4BD08B' },
    { label: 'AVG RELAY TIME', value: avgRelay, trend: measured.length ? `${measured.length} measured` : 'no relays yet', valColor: '#E9E5F2', trendColor: '#4BD08B' },
    { label: 'STUCK / TIMING OUT', value: String(stuckCount), trend: stuckCount > 0 ? 'action needed' : 'channels clear', valColor: stuckCount > 0 ? '#F05D5D' : '#E9E5F2', trendColor: stuckCount > 0 ? '#F05D5D' : '#6E6588' },
    { label: 'ACTIVE CHANNELS', value: String(ALL_DIRECTIONS.length), trend: awaitingAcks !== undefined ? `${awaitingAcks} awaiting ack` : '— stable', valColor: '#E9E5F2', trendColor: '#6E6588' },
  ]

  const history = historyEntries.map((e) => ({
    hash: truncHash(e.hash),
    seq: e.sequence,
    route: e.route,
    amount: e.amount,
    gas: e.gasFee,
    time: formatClock(e.timeMs),
    link: e.link,
  }))

  const routeLabel = `${chainName(src)} → ${chainName(dst)} · ${channelFor(src, dst) ?? 'no channel'}`
  const walletAddress = addresses[src] ?? Object.values(addresses)[0]
  const hubHeight = blocks['cosmoshub-4']?.height

  return (
    <div className="app">
      {scanlines && <div className="scanlines" />}
      <TopNav
        connected={connected}
        connecting={walletStatus === 'connecting'}
        installNeeded={walletStatus === 'not-installed'}
        address={walletAddress ? truncAddress(walletAddress) : undefined}
        blockHeight={hubHeight?.toLocaleString()}
        onConnect={connectWallet}
        onDisconnect={disconnect}
      />
      <div className="main">
        <RouteSelector
          src={src}
          dst={dst}
          chains={chains}
          pair={pair}
          onSrcChange={(id) => {
            setSrc(id)
            if (id === dst) setDst(src)
          }}
          onDstChange={(id) => {
            setDst(id)
            if (id === src) setSrc(dst)
          }}
        />
        <StatsRow stats={stats} />
        <PendingTransfers
          loading={isLoading}
          packets={filtered}
          routeLabel={routeLabel}
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          mineOnly={mineOnly}
          onMineOnlyChange={setMineOnly}
          mineDisabled={!connected}
          onRelay={openRelay}
        />
        <RelayHistory open={historyOpen} onToggle={() => setHistoryOpen((o) => !o)} history={history} />
      </div>
      {modal && (
        <RelayModal
          packet={modal.display}
          signing={relay.isPending}
          onClose={closeModal}
          onSign={signRelay}
          msgType={
            modal.relayKind === 'timeout'
              ? 'ibc.core.channel.v1.MsgTimeout'
              : 'ibc.core.channel.v1.MsgRecvPacket'
          }
          gasEstimate={estimateFeeDisplay(
            modal.relayKind === 'timeout' ? modal.domain.pair.src : modal.domain.pair.dst,
          )}
          note={
            modal.relayKind === 'timeout'
              ? `timeout expired — broadcasts on ${chainName(modal.domain.pair.src)} and refunds the sender`
              : undefined
          }
        />
      )}
      <Toasts toasts={toasts} />
    </div>
  )
}
