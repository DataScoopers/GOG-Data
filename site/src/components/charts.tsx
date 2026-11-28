import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Scatter,
  ScatterChart,
  ZAxis,
  BarChart as RechartsBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CountEntry, PricePoint, YearEntry } from '../data'
import { integer, money } from '../data'

export function StatCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  )
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number | string; name?: string }>; label?: string | number }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      <span>{integer(Number(item.value || 0))} products</span>
    </div>
  )
}

function PriceTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number | null }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      <span>{money(payload[0].value ?? null)}</span>
    </div>
  )
}

export function BarChart({ title, data, accent = 'purple' }: { title: string; data: CountEntry[]; accent?: string }) {
  const height = Math.min(Math.max(data.length * 28 + 42, 180), 470)
  return (
    <section className="chart-card">
      <div className="chart-heading">
        <h3>{title}</h3>
      </div>
      <div className="chart-frame" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RechartsBarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 4 }} barCategoryGap={5}>
            <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
            <XAxis type="number" hide />
            <YAxis
              dataKey="name"
              type="category"
              width={112}
              tick={{ fill: 'var(--text-soft)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover-bg)' }} />
            <Bar dataKey="count" fill={`var(--chart-${accent})`} radius={[0, 5, 5, 0]} maxBarSize={14} isAnimationActive={false} />
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

export function ReleaseChart({ data }: { data: YearEntry[] }) {
  if (!data.length) return null
  const minYear = Math.min(...data.map((entry) => entry.year))
  const maxYear = Math.max(...data.map((entry) => entry.year))
  return (
    <section className="chart-card chart-wide">
      <div className="chart-heading split">
        <h3>Release years</h3>
        <span>{minYear} to {maxYear}</span>
      </div>
      <div className="chart-frame release-frame">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 18, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="releaseFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-purple)" stopOpacity={0.32} />
                <stop offset="100%" stopColor="var(--chart-purple)" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis
              dataKey="year"
              tick={{ fill: 'var(--text-soft)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              tick={{ fill: 'var(--text-soft)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--chart-purple)', strokeWidth: 1 }} />
            <Area type="monotone" dataKey="count" stroke="var(--chart-purple)" strokeWidth={2.5} fill="url(#releaseFill)" activeDot={{ r: 5 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

export function PriceHistoryChart({ rows }: { rows: PricePoint[] }) {
  if (!rows.length) {
    return <p className="muted-text">No collected price history for this product yet.</p>
  }
  return (
    <div className="price-history-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="priceFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-mint)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--chart-mint)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: 'var(--text-soft)', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            minTickGap={32}
          />
          <YAxis
            tickFormatter={(value) => `$${Math.round(Number(value) / 100)}`}
            tick={{ fill: 'var(--text-soft)', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={38}
          />
          <Tooltip content={<PriceTooltip />} cursor={{ stroke: 'var(--chart-mint)', strokeWidth: 1 }} />
          <Area type="stepAfter" dataKey="price" stroke="var(--chart-mint)" strokeWidth={2.2} fill="url(#priceFill)" connectNulls isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function PlatformDonut({ data }: { data: CountEntry[] }) {
  const colors = ['var(--chart-blue)', 'var(--chart-purple)', 'var(--chart-mint)']
  return (
    <section className="chart-card">
      <div className="chart-heading"><h3>Platform support share</h3></div>
      <div className="chart-frame" style={{ height: 230 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<ChartTooltip />} />
            <Pie data={data} dataKey="count" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={3} isAnimationActive={false}>
              {data.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

export function PriceRatingScatter({ data }: { data: Array<{ price: number; rating: number; reviews: number; title: string }> }) {
  return (
    <section className="chart-card chart-wide">
      <div className="chart-heading split"><h3>Price and rating</h3><span>Rated paid products, sampled</span></div>
      <div className="chart-frame release-frame">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 18, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="price" type="number" tickFormatter={(v) => `$${Math.round(Number(v) / 100)}`} tick={{ fill: 'var(--text-soft)', fontSize: 12 }} tickLine={false} axisLine={false} />
            <YAxis dataKey="rating" type="number" domain={[1, 5]} tick={{ fill: 'var(--text-soft)', fontSize: 12 }} tickLine={false} axisLine={false} width={34} />
            <ZAxis dataKey="reviews" range={[18, 180]} />
            <Tooltip cursor={{ stroke: 'var(--chart-orange)' }} content={({ active, payload }) => active && payload?.length ? <div className="chart-tooltip"><strong>{payload[0].payload.title}</strong><span>{money(payload[0].payload.price)} · {payload[0].payload.rating.toFixed(1)}</span></div> : null} />
            <Scatter data={data} fill="var(--chart-orange)" fillOpacity={0.62} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
