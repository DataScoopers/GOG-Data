import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PricePoint } from '../data'
import { money } from '../data'

function PriceTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number | null }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      <span>{money(payload[0].value ?? null)}</span>
    </div>
  )
}

export default function PriceHistoryChart({ rows }: { rows: PricePoint[] }) {
  return (
    <div className="price-history-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="priceFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-accent)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--chart-accent)" stopOpacity={0.02} />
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
          <Tooltip content={<PriceTooltip />} cursor={{ stroke: 'var(--chart-accent)', strokeWidth: 1 }} />
          <Area type="stepAfter" dataKey="price" stroke="var(--chart-accent)" strokeWidth={2} fill="url(#priceFill)" connectNulls isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
