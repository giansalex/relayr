import type { Toast, ToastKind } from '../types'

const TOAST_COLORS: Record<ToastKind, { color: string; border: string }> = {
  success: { color: '#4BD08B', border: 'rgba(75,208,139,0.35)' },
  warning: { color: '#E5B84B', border: 'rgba(229,184,75,0.35)' },
  error: { color: '#F05D5D', border: 'rgba(240,93,93,0.35)' },
}

interface ToastsProps {
  toasts: Toast[]
}

export function Toasts({ toasts }: ToastsProps) {
  return (
    <div className="toasts">
      {toasts.map((t) => {
        const { color, border } = TOAST_COLORS[t.kind]
        return (
          <div key={t.id} className="toast" style={{ borderColor: border, borderLeftColor: color }}>
            <span className="toast-icon" style={{ color }}>
              {t.icon}
            </span>
            <div>
              <div className="toast-title">{t.title}</div>
              <div className="toast-detail">{t.detail}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
