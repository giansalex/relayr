import type { Stat } from '../types'

interface StatsRowProps {
  stats: Stat[]
}

export function StatsRow({ stats }: StatsRowProps) {
  return (
    <div className="stats-grid">
      {stats.map((s) => (
        <div key={s.label} className="panel stat-card">
          <div className="stat-label">{s.label}</div>
          <div className="stat-body">
            <span className="stat-value" style={{ color: s.valColor }}>
              {s.value}
            </span>
            <span className="stat-trend" style={{ color: s.trendColor }}>
              {s.trend}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
