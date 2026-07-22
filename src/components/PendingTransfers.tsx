import type { ChangeEvent } from 'react'
import { STATUS_META, chainName, channelFor } from '../data'
import type { Packet, StatusFilter } from '../types'
import { OrbitLogo } from './OrbitLogo'

interface PendingTransfersProps {
  loading: boolean
  packets: Packet[]
  routeLabel: string
  search: string
  onSearchChange: (value: string) => void
  statusFilter: StatusFilter
  onStatusFilterChange: (value: StatusFilter) => void
  mineOnly: boolean
  onMineOnlyChange: (value: boolean) => void
  /** no wallet connected — the filter can't apply, so the toggle is inert */
  mineDisabled: boolean
  onRelay: (packet: Packet) => void
}

const GRID = 'transfers-grid'

function SkeletonRows() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className={`${GRID} skeleton-row`}>
          {[0, 1, 2, 3, 4, 5, 6].map((col) => (
            <span key={col} className="skeleton" style={{ animationDelay: `${col * 0.1}s` }} />
          ))}
        </div>
      ))}
    </>
  )
}

function EmptyState() {
  return (
    <div className="empty-state">
      <OrbitLogo size={44} opacity={0.5} />
      <div className="empty-title">No pending transfers</div>
      <div className="empty-detail">all packets on this route have been relayed · channels clear</div>
    </div>
  )
}

function PacketRow({ packet, onRelay }: { packet: Packet; onRelay: (p: Packet) => void }) {
  const st = STATUS_META[packet.status]
  return (
    <div className={`${GRID} table-row`}>
      <span className="cell-seq">#{packet.seq}</span>
      <span className="cell-route">
        <span className="route-names">
          {chainName(packet.src)} → {chainName(packet.dst)}
        </span>
        <span className="route-chan">{channelFor(packet.src, packet.dst) ?? '—'}</span>
      </span>
      <span className="cell-parties">
        {packet.sender} <span className="arrow">→</span> {packet.receiver}
      </span>
      <span className="cell-amount right">
        <span style={{ color: '#E9E5F2' }}>{packet.amount}</span>{' '}
        <span className="denom">{packet.denom}</span>
      </span>
      <span>
        <span
          className="status-badge"
          style={{ color: st.color, background: st.bg, borderColor: st.border }}
        >
          <span className="status-dot" style={{ background: st.color }} />
          {st.label}
        </span>
      </span>
      <span className="cell-age" style={{ color: packet.status === 'pending' ? '#9C93B8' : st.color }}>
        {packet.age}
      </span>
      <span>
        <button className="btn-relay" onClick={() => onRelay(packet)}>
          RELAY ▸
        </button>
      </span>
    </div>
  )
}

export function PendingTransfers({
  loading,
  packets,
  routeLabel,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  mineOnly,
  onMineOnlyChange,
  mineDisabled,
  onRelay,
}: PendingTransfersProps) {
  const handleFilter = (e: ChangeEvent<HTMLSelectElement>) =>
    onStatusFilterChange(e.target.value as StatusFilter)

  return (
    <div className="panel table-panel">
      <div className="panel-toolbar">
        <span className="section-title">PENDING TRANSFERS</span>
        <span className="count-pill">{packets.length} SHOWN</span>
        <span className="route-chip">{routeLabel}</span>
        <div className="spacer" />
        <input
          className="search-input"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="search seq / address / denom"
        />
        <button
          className={`filter-toggle${mineOnly && !mineDisabled ? ' active' : ''}`}
          onClick={() => onMineOnlyChange(!mineOnly)}
          disabled={mineDisabled}
          title={
            mineDisabled
              ? 'connect Keplr to filter by your wallet'
              : 'show only transfers sent or received by your wallet'
          }
        >
          MY WALLET
        </button>
        <select className="filter-select" value={statusFilter} onChange={handleFilter}>
          <option value="all">ALL STATUS</option>
          <option value="pending">PENDING</option>
          <option value="stuck">STUCK</option>
          <option value="timeout">TIMING OUT</option>
        </select>
      </div>
      <div className="scroll-x">
        <div className="transfers-table">
          <div className={`${GRID} table-head`}>
            <span>SEQ</span>
            <span>ROUTE</span>
            <span>SENDER → RECEIVER</span>
            <span className="right">AMOUNT</span>
            <span>STATUS</span>
            <span>AGE</span>
            <span />
          </div>
          {loading && <SkeletonRows />}
          {!loading && packets.length > 0 &&
            packets.map((p) => <PacketRow key={p.key ?? p.seq} packet={p} onRelay={onRelay} />)}
          {!loading && packets.length === 0 && <EmptyState />}
        </div>
      </div>
    </div>
  )
}
