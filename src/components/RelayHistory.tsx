import type { HistoryEntry } from '../types'

interface RelayHistoryProps {
  open: boolean
  onToggle: () => void
  history: HistoryEntry[]
}

export function RelayHistory({ open, onToggle, history }: RelayHistoryProps) {
  return (
    <div className="panel table-panel">
      <button className="history-toggle" onClick={onToggle}>
        <span className="section-title">RELAY HISTORY</span>
        <span className="subtitle">last 24h · gas paid from connected wallet</span>
        <span className="spacer" />
        <span className="chevron">{open ? '[−] COLLAPSE' : '[+] EXPAND'}</span>
      </button>
      {open && (
        <div className="scroll-x history-body">
          <div className="history-table">
            <div className="history-grid table-head">
              <span>TX HASH</span>
              <span>SEQ</span>
              <span>ROUTE</span>
              <span className="right">AMOUNT</span>
              <span className="right">GAS PAID</span>
              <span className="right">TIME</span>
            </div>
            {history.map((h) => (
              <div key={`${h.hash}-${h.seq}`} className="history-grid table-row">
                <span className="cell-hash">
                  <a href={h.link} target="_blank" rel="noreferrer">
                    {h.hash} ↗
                  </a>
                </span>
                <span className="cell-mono-dim">#{h.seq}</span>
                <span className="cell-plain">{h.route}</span>
                <span className="cell-mono right">{h.amount}</span>
                <span className="cell-mono-dim right">{h.gas}</span>
                <span className="cell-time right">{h.time}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
