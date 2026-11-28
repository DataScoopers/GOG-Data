import type { CountEntry, YearEntry } from '../data'
import { integer } from '../data'

export function StatCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  )
}

export function BarChart({ title, data, accent = 'purple' }: { title: string; data: CountEntry[]; accent?: string }) {
  const max = Math.max(...data.map((entry) => entry.count), 1)
  return (
    <section className="chart-card">
      <div className="chart-heading">
        <h3>{title}</h3>
      </div>
      <div className="bar-rows">
        {data.map((entry) => (
          <div className="bar-row" key={entry.name}>
            <span className="bar-label" title={entry.name}>{entry.name}</span>
            <span className="bar-track">
              <span
                className={`bar-fill ${accent}`}
                style={{ width: `${Math.max((entry.count / max) * 100, 2)}%` }}
              />
            </span>
            <span className="bar-value">{integer(entry.count)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function ReleaseChart({ data }: { data: YearEntry[] }) {
  const width = 760
  const height = 230
  const pad = 24
  if (!data.length) return null
  const minYear = Math.min(...data.map((entry) => entry.year))
  const maxYear = Math.max(...data.map((entry) => entry.year))
  const maxCount = Math.max(...data.map((entry) => entry.count), 1)
  const span = Math.max(maxYear - minYear, 1)
  const points = data.map((entry) => {
    const x = pad + ((entry.year - minYear) / span) * (width - pad * 2)
    const y = height - pad - (entry.count / maxCount) * (height - pad * 2)
    return { x, y, ...entry }
  })
  const line = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`

  return (
    <section className="chart-card chart-wide">
      <div className="chart-heading split">
        <h3>Release years</h3>
        <span>{minYear} to {maxYear}</span>
      </div>
      <svg className="release-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Products by release year">
        <defs>
          <linearGradient id="releaseFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6d4fc2" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6d4fc2" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = height - pad - step * (height - pad * 2)
          return <line key={step} x1={pad} x2={width - pad} y1={y} y2={y} className="grid-line" />
        })}
        <polygon points={area} fill="url(#releaseFill)" />
        <polyline points={line} fill="none" stroke="#6d4fc2" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point) => (
          <circle key={point.year} cx={point.x} cy={point.y} r="3">
            <title>{`${point.year}: ${integer(point.count)} products`}</title>
          </circle>
        ))}
        <text x={pad} y={height - 4} className="axis-label">{minYear}</text>
        <text x={width - pad} y={height - 4} textAnchor="end" className="axis-label">{maxYear}</text>
      </svg>
    </section>
  )
}
