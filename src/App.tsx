import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { INITIAL_HISTORY, INITIAL_PACKETS, chainName, channelFor } from './data'
import type { HistoryEntry, Packet, Stat, StatusFilter, Toast } from './types'
import { TopNav } from './components/TopNav'
import { RouteSelector } from './components/RouteSelector'
import { StatsRow } from './components/StatsRow'
import { PendingTransfers } from './components/PendingTransfers'
import { RelayHistory } from './components/RelayHistory'
import { RelayModal } from './components/RelayModal'
import { Toasts } from './components/Toasts'

export interface AppProps {
  /** demo: start with the wallet already connected */
  startConnected?: boolean
  /** demo: force the pending-transfers empty state */
  showEmptyState?: boolean
  /** CRT scanline overlay texture */
  scanlines?: boolean
}

const TOAST_DURATION = 4200
const HEX = '0123456789ABCDEF'

function randomHash(): string {
  const pick = (n: number) =>
    Array.from({ length: n }, () => HEX[Math.floor(Math.random() * 16)]).join('')
  return `${pick(6)}…${pick(4)}`
}

export default function App({ startConnected = false, showEmptyState = false, scanlines = true }: AppProps) {
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(startConnected)
  const [connecting, setConnecting] = useState(false)
  const [src, setSrc] = useState('cosmoshub-4')
  const [dst, setDst] = useState('osmosis-1')
  const [routeOn, setRouteOn] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [historyOpen, setHistoryOpen] = useState(true)
  const [modal, setModal] = useState<Packet | null>(null)
  const [signing, setSigning] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [relayedSession, setRelayedSession] = useState(0)
  const [packets, setPackets] = useState<Packet[]>(INITIAL_PACKETS)
  const [history, setHistory] = useState<HistoryEntry[]>(INITIAL_HISTORY)

  const toastIdRef = useRef(0)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  const schedule = useCallback((fn: () => void, ms: number) => {
    const timers = timersRef.current
    const id = setTimeout(() => {
      timers.delete(id)
      fn()
    }, ms)
    timers.add(id)
  }, [])

  useEffect(() => {
    const timers = timersRef.current
    return () => timers.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    schedule(() => setLoading(false), 1100)
  }, [schedule])

  const pushToast = useCallback(
    (toast: Omit<Toast, 'id'>) => {
      const id = ++toastIdRef.current
      setToasts((ts) => [...ts, { ...toast, id }])
      schedule(() => setToasts((ts) => ts.filter((t) => t.id !== id)), TOAST_DURATION)
    },
    [schedule],
  )

  const connectWallet = () => {
    if (connecting) return
    setConnecting(true)
    schedule(() => {
      setConnecting(false)
      setConnected(true)
      pushToast({
        kind: 'success',
        icon: '✓',
        title: 'Keplr connected',
        detail: 'cosmos1qy3…x8f2 · 3 chains authorized',
      })
    }, 1000)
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
    setSigning(false)
    setModal(packet)
  }

  const closeModal = () => {
    if (!signing) setModal(null)
  }

  const signRelay = () => {
    const packet = modal
    if (!packet || signing) return
    setSigning(true)
    schedule(() => {
      setSigning(false)
      setModal(null)
      if (packet.fails) {
        pushToast({
          kind: 'error',
          icon: '✕',
          title: 'Relay failed',
          detail: `seq #${packet.seq} · out of gas: insufficient fee`,
        })
      } else {
        setRelayedSession((n) => n + 1)
        setPackets((ps) => ps.filter((p) => p.seq !== packet.seq))
        setHistory((hs) => [
          {
            hash: randomHash(),
            seq: packet.seq,
            route: `${chainName(packet.src)} → ${chainName(packet.dst)}`,
            amount: `${packet.amount} ${packet.denom}`,
            gas: '0.0042 ATOM',
            time: 'just now',
            link: 'https://www.mintscan.io/cosmos',
          },
          ...hs,
        ])
        pushToast({
          kind: 'success',
          icon: '✓',
          title: 'Packet relayed',
          detail: `seq #${packet.seq} · MsgRecvPacket confirmed in block`,
        })
      }
    }, 1800)
  }

  const filtered = useMemo(() => {
    if (showEmptyState) return []
    const q = search.trim().toLowerCase()
    return packets.filter(
      (p) =>
        (statusFilter === 'all' || p.status === statusFilter) &&
        (!routeOn || (p.src === src && p.dst === dst)) &&
        (!q ||
          p.seq.includes(q) ||
          p.sender.toLowerCase().includes(q) ||
          p.receiver.toLowerCase().includes(q) ||
          p.denom.toLowerCase().includes(q)),
    )
  }, [packets, statusFilter, routeOn, src, dst, search, showEmptyState])

  const stats = useMemo<Stat[]>(() => {
    const pending = packets.filter((p) => p.status === 'pending').length
    const stuck = packets.length - pending
    return [
      { label: 'PENDING PACKETS', value: String(pending), trend: '+3 /hr', valColor: '#E9E5F2', trendColor: '#E5B84B' },
      { label: 'RELAYED · 24H', value: (1208 + relayedSession).toLocaleString(), trend: '+12%', valColor: '#E9E5F2', trendColor: '#4BD08B' },
      { label: 'AVG RELAY TIME', value: '6.4s', trend: '−0.8s', valColor: '#E9E5F2', trendColor: '#4BD08B' },
      { label: 'STUCK / TIMING OUT', value: String(stuck), trend: '+1 today', valColor: stuck > 0 ? '#F05D5D' : '#E9E5F2', trendColor: '#F05D5D' },
      { label: 'ACTIVE CHANNELS', value: '9', trend: '— stable', valColor: '#E9E5F2', trendColor: '#6E6588' },
    ]
  }, [packets, relayedSession])

  const routeLabel = `${chainName(src)} → ${chainName(dst)} · ${channelFor(src, dst) ?? 'no channel'}`

  return (
    <div className="app">
      {scanlines && <div className="scanlines" />}
      <TopNav connected={connected} connecting={connecting} onConnect={connectWallet} />
      <div className="main">
        <RouteSelector
          src={src}
          dst={dst}
          onSrcChange={(id) => {
            setSrc(id)
            setRouteOn(true)
          }}
          onDstChange={(id) => {
            setDst(id)
            setRouteOn(true)
          }}
        />
        <StatsRow stats={stats} />
        <PendingTransfers
          loading={loading}
          packets={filtered}
          routeOn={routeOn}
          routeLabel={routeLabel}
          onClearRoute={() => setRouteOn(false)}
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onRelay={openRelay}
        />
        <RelayHistory open={historyOpen} onToggle={() => setHistoryOpen((o) => !o)} history={history} />
      </div>
      {modal && <RelayModal packet={modal} signing={signing} onClose={closeModal} onSign={signRelay} />}
      <Toasts toasts={toasts} />
    </div>
  )
}
