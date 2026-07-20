import { chainName, channelFor } from '../data'
import type { Packet } from '../types'

interface RelayModalProps {
  packet: Packet
  signing: boolean
  onClose: () => void
  onSign: () => void
  msgType?: string
  gasEstimate?: string
  /** extra context line, e.g. the direction flip for MsgTimeout */
  note?: string
}

export function RelayModal({
  packet,
  signing,
  onClose,
  onSign,
  msgType,
  gasEstimate,
  note,
}: RelayModalProps) {
  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-head">
          <svg width="20" height="20" viewBox="0 0 32 32">
            <circle cx="16" cy="16" r="2.6" fill="#B98CFF" />
            <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#7B2FE3" strokeWidth="1.4" />
            <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#7B2FE3" strokeWidth="1.4" transform="rotate(90 16 16)" />
          </svg>
          <span className="section-title">RELAY PACKET</span>
          <span className="spacer" />
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="kv">
            <span className="k">SEQUENCE</span>
            <span style={{ color: '#B98CFF' }}>#{packet.seq}</span>
          </div>
          <div className="kv">
            <span className="k">ROUTE</span>
            <span>
              {chainName(packet.src)} → {chainName(packet.dst)}
            </span>
          </div>
          <div className="kv">
            <span className="k">CHANNEL</span>
            <span>{channelFor(packet.src, packet.dst) ?? '—'}</span>
          </div>
          <div className="kv">
            <span className="k">SENDER</span>
            <span>{packet.sender}</span>
          </div>
          <div className="kv">
            <span className="k">RECEIVER</span>
            <span>{packet.receiver}</span>
          </div>
          <div className="kv">
            <span className="k">AMOUNT</span>
            <span style={{ color: '#E9E5F2' }}>
              {packet.amount} {packet.denom}
            </span>
          </div>
          <div className="kv">
            <span className="k">MSG TYPE</span>
            <span>{msgType ?? 'ibc.core.channel.v1.MsgRecvPacket'}</span>
          </div>
          <div className="kv kv-gas">
            <span className="k">EST. GAS FEE</span>
            <span style={{ color: '#E5B84B' }}>{gasEstimate ?? '—'}</span>
          </div>
          {note && (
            <div className="kv">
              <span className="k">NOTE</span>
              <span style={{ color: '#E5B84B' }}>{note}</span>
            </div>
          )}
        </div>
        <div className="modal-foot">
          <button className="btn-cancel" onClick={onClose}>
            CANCEL
          </button>
          <button className="btn-sign" onClick={onSign}>
            {signing && (
              <svg width="15" height="15" viewBox="0 0 32 32" className="spinner">
                <circle cx="16" cy="16" r="2.6" fill="#fff" />
                <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#fff" strokeWidth="2" />
              </svg>
            )}
            {signing ? 'AWAITING KEPLR SIGNATURE…' : 'APPROVE & SIGN'}
          </button>
        </div>
      </div>
    </div>
  )
}
