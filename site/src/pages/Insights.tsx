import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  BarChart as RechartsBarChart,
} from 'recharts'
import type { CountEntry, Product, Stats, YearEntry } from '../data'
import { compact, integer, money, sizeText } from '../data'
import { languageName } from '../lang'
import { navigate } from '../router'

const CHART_COLORS = ['var(--chart-accent)', 'var(--chart-teal)', 'var(--chart-blue)', 'var(--chart-slate)']

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number | string; name?: string; payload?: { name?: string } }>; label?: string | number }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const name = label ?? item.payload?.name ?? item.name ?? ''
  return (
    <div className="chart-tooltip">
      <strong>{name}</strong>
      <span>{integer(Number(item.value || 0))} products</span>
    </div>
  )
}

function DonutTooltip({ active, payload, total }: { active?: boolean; payload?: Array<{ value?: number; payload?: { name?: string } }>; total: number }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const value = Number(item.value || 0)
  return (
    <div className="chart-tooltip">
      <strong>{item.payload?.name}</strong>
      <span>{integer(value)} products, {total ? Math.round((value / total) * 100) : 0}%</span>
    </div>
  )
}

function truncate(name: string, max = 22): string {
  return name.length > max ? `${name.slice(0, max - 1)}...` : name
}

function useNarrow(breakpoint = 560): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth <= breakpoint)
  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${breakpoint}px)`)
    const update = () => setNarrow(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [breakpoint])
  return narrow
}

export function HBarChart({ title, data, color = 'var(--chart-accent)', names, linkFor }: { title: string; data: CountEntry[]; color?: string; names?: Record<string, string>; linkFor?: (name: string) => string | null }) {
  const narrow = useNarrow()
  const rows = data.map((entry) => ({ ...entry, label: names?.[entry.name] || entry.name }))
  const height = Math.min(rows.length * 28 + 34, 460)
  const clickBar = (payload: unknown) => {
    if (!linkFor) return
    const name = (payload as { name?: string })?.name || ((payload as { payload?: { name?: string } })?.payload?.name)
    if (!name) return
    const target = linkFor(name)
    if (target) navigate(target)
  }
  return (
    <section className="chart-card">
      <div className="chart-heading"><h3>{title}</h3></div>
      <div className="chart-frame" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RechartsBarChart data={rows} layout="vertical" margin={{ top: 4, right: 44, bottom: 4, left: 4 }} barCategoryGap={4}>
            <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
            <XAxis type="number" hide />
            <YAxis
              dataKey="label"
              type="category"
              width={narrow ? 104 : 180}
              tick={{ fill: 'var(--text-soft)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(name: string) => truncate(name, narrow ? 14 : 26)}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover-bg)' }} />
            <Bar dataKey="count" fill={color} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} onClick={clickBar} className={linkFor ? 'clickable-bar' : undefined}>
              <LabelList dataKey="count" position="right" formatter={(value: unknown) => compact(Number(value))} fill="var(--text-muted)" fontSize={11} />
            </Bar>
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

function ReleaseChart({ data }: { data: YearEntry[] }) {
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
          <AreaChart data={data} margin={{ top: 8, right: 18, bottom: 0, left: 0 }} onClick={(state: unknown) => {
            const year = Number((state as { activeLabel?: string | number })?.activeLabel)
            if (year) navigate(`/advanced?from=${year}-01-01&to=${year}-12-31`)
          }} className="clickable-chart">
            <defs>
              <linearGradient id="releaseFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-accent)" stopOpacity={0.3} />
                <stop offset="100%" stopColor="var(--chart-accent)" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="year" tick={{ fill: 'var(--text-soft)', fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={28} />
            <YAxis tick={{ fill: 'var(--text-soft)', fontSize: 12 }} tickLine={false} axisLine={false} width={44} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--chart-accent)', strokeWidth: 1 }} />
            <Area type="monotone" dataKey="count" stroke="var(--chart-accent)" strokeWidth={2} fill="url(#releaseFill)" activeDot={{ r: 4, onClick: (_event: unknown, payload: unknown) => {
              const year = (payload as { payload?: { year?: number } })?.payload?.year
              if (year) navigate(`/advanced?from=${year}-01-01&to=${year}-12-31`)
            } }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

function PlatformDonut({ data }: { data: CountEntry[] }) {
  const total = data.reduce((sum, entry) => sum + entry.count, 0)
  return (
    <section className="chart-card">
      <div className="chart-heading"><h3>Platform support</h3></div>
      <div className="chart-frame donut-frame" style={{ height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<DonutTooltip total={total} />} />
            <Pie data={data} dataKey="count" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={3} isAnimationActive={false} onClick={(entry: unknown) => {
              const name = (entry as { name?: string })?.name
              const os = name === 'Windows' ? 'windows' : name === 'macOS' ? 'macos' : name === 'Linux' ? 'linux' : ''
              if (os) navigate(`/?os=${os}`)
            }} className="clickable-bar">
              {data.map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <strong>{compact(total)}</strong>
          <span>platforms</span>
        </div>
      </div>
      <ul className="donut-legend">
        {data.map((entry, index) => (
          <li key={entry.name}>
            <span className="legend-dot" style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />
            {entry.name} <span className="muted-inline">{integer(entry.count)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PriceRatingScatter({ data }: { data: Array<{ price: number; rating: number; reviews: number; title: string }> }) {
  return (
    <section className="chart-card chart-wide">
      <div className="chart-heading split"><h3>Price vs rating</h3><span>Rated paid products, sampled</span></div>
      <div className="chart-frame release-frame">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 18, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="price" type="number" tickFormatter={(value) => `$${Math.round(Number(value) / 100)}`} tick={{ fill: 'var(--text-soft)', fontSize: 12 }} tickLine={false} axisLine={false} />
            <YAxis dataKey="rating" type="number" domain={[1, 5]} tick={{ fill: 'var(--text-soft)', fontSize: 12 }} tickLine={false} axisLine={false} width={34} />
            <ZAxis dataKey="reviews" range={[18, 180]} />
            <Tooltip
              cursor={{ stroke: 'var(--chart-blue)' }}
              content={({ active, payload }) => active && payload?.length ? (
                <div className="chart-tooltip">
                  <strong>{payload[0].payload.title}</strong>
                  <span>{money(payload[0].payload.price)}, rating {payload[0].payload.rating.toFixed(1)}</span>
                </div>
              ) : null}
            />
            <Scatter data={data} fill="var(--chart-blue)" fillOpacity={0.6} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

const typeParam = (name: string) => name.toLowerCase()

function priceBucketLink(name: string): string | null {
  if (name === 'Free') return '/?price=free'
  if (name === 'Under $5') return '/advanced?maxPrice=5'
  if (name === '$5 to $9.99') return '/advanced?minPrice=5&maxPrice=10'
  if (name === '$10 to $19.99') return '/advanced?minPrice=10&maxPrice=20'
  if (name === '$20 to $39.99') return '/advanced?minPrice=20&maxPrice=40'
  if (name === '$40 and up') return '/advanced?minPrice=40'
  return null
}

function discountBucketLink(name: string): string | null {
  if (name === '1% to 24%') return '/advanced?minDiscount=1'
  if (name === '25% to 49%') return '/advanced?minDiscount=25'
  if (name === '50% to 74%') return '/advanced?minDiscount=50'
  if (name === '75% and up') return '/advanced?minDiscount=75'
  return null
}

function ratingBucketLink(name: string): string | null {
  if (name === '3 to 3.9') return '/advanced?minRating=3'
  if (name === '4 to 4.4') return '/advanced?minRating=4'
  if (name === '4.5 and up') return '/advanced?minRating=4.5'
  return null
}

export default function Insights({ products, stats }: { products: Product[]; stats: Stats }) {
  useEffect(() => {
    document.title = 'Insights - GOG Data'
  }, [])

  const scatterData = useMemo(() => products
    .filter((product) => product.price !== null && product.price > 0 && product.rating !== null)
    .filter((_, index) => index % 8 === 0)
    .map((product) => ({ price: product.price || 0, rating: product.rating || 0, reviews: product.reviews, title: product.title })), [products])

  const languageNames = useMemo(() => Object.fromEntries(stats.languages.map((entry) => [entry.name, languageName(entry.name)])), [stats])

  const strip = [
    { label: 'Free products', value: integer(stats.freeCount) },
    { label: 'Coming soon', value: integer(stats.upcomingReleaseCount) },
    { label: 'Series', value: integer(stats.seriesCount) },
    { label: 'With price history', value: integer(stats.priceHistory.productCount) },
    { label: 'Average price', value: stats.price.average === null ? 'Unknown' : money(stats.price.average) },
    { label: 'Average rating', value: stats.rating.average === null ? 'Unknown' : stats.rating.average.toFixed(2) },
    { label: 'Largest download', value: stats.sizeMb.max === null ? 'Unknown' : sizeText(stats.sizeMb.max) },
  ]

  return (
    <div className="container">
      <div className="page-header">
        <h1>Insights</h1>
        <p className="muted-line">Counts calculated from the same snapshot used by the catalog.</p>
      </div>

      <div className="stat-strip" aria-label="Catalog insights">
        {strip.map((item) => (
          <div key={item.label} className="stat-strip-item">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      <h2 className="section-heading">Catalog</h2>
      <div className="charts-grid">
        <ReleaseChart data={stats.releaseYears} />
        <HBarChart title="Product types" data={stats.typeCounts} linkFor={(name) => `/?type=${typeParam(name)}`} />
        <PlatformDonut data={stats.osCounts} />
      </div>

      <h2 className="section-heading">Pricing</h2>
      <div className="charts-grid">
        <HBarChart title="Price distribution" data={stats.priceBuckets} color="var(--chart-teal)" linkFor={priceBucketLink} />
        <HBarChart title="Discount depth" data={stats.discountBuckets} color="var(--chart-blue)" linkFor={discountBucketLink} />
        <PriceRatingScatter data={scatterData} />
      </div>

      <h2 className="section-heading">Quality</h2>
      <div className="charts-grid">
        <HBarChart title="Rating distribution" data={stats.ratingBuckets} color="var(--chart-teal)" linkFor={ratingBucketLink} />
        <HBarChart title="Age rating systems" data={stats.ageRatings} color="var(--chart-slate)" linkFor={(name) => `/advanced?age=${encodeURIComponent(name)}`} />
      </div>

      <h2 className="section-heading">People and content</h2>
      <div className="charts-grid">
        <HBarChart title="Top genres" data={stats.topGenres} linkFor={(name) => `/?genre=${encodeURIComponent(name)}`} />
        <HBarChart title="Top tags" data={stats.topTags} color="var(--chart-teal)" linkFor={(name) => `/advanced?tag=${encodeURIComponent(name)}`} />
        <HBarChart title="Top developers" data={stats.topDevelopers} color="var(--chart-blue)" linkFor={(name) => `/advanced?dev=${encodeURIComponent(name)}`} />
        <HBarChart title="Top publishers" data={stats.topPublishers} color="var(--chart-slate)" linkFor={(name) => `/advanced?pub=${encodeURIComponent(name)}`} />
        <HBarChart title="Top series" data={stats.topSeries} linkFor={(name) => `/advanced?series=${encodeURIComponent(name)}`} />
        <HBarChart title="Top features" data={stats.topFeatures} color="var(--chart-teal)" linkFor={(name) => `/advanced?feature=${encodeURIComponent(name)}`} />
        <HBarChart title="Technologies" data={stats.technologies} color="var(--chart-blue)" linkFor={(name) => `/advanced?tech=${encodeURIComponent(name)}`} />
        <HBarChart title="Languages" data={stats.languages} color="var(--chart-slate)" names={languageNames} linkFor={(name) => `/advanced?lang=${encodeURIComponent(name)}`} />
      </div>
    </div>
  )
}
