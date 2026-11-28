import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { Search } from 'lucide-react'
import type { Product, Stats } from '../data'
import { integer } from '../data'
import { Link, useRoute } from '../router'
import { filtersFromParams } from '../search'
import { ResultsList, ResultsToolbar, useFiltered } from '../components/Results'

function StatStrip({ stats }: { stats: Stats }) {
  const linux = stats.osCounts.find((entry) => entry.name === 'Linux')?.count ?? 0
  const items = [
    { label: 'Products', value: integer(stats.productCount) },
    { label: 'Games and packs', value: integer(stats.gamePackCount) },
    { label: 'Discounted', value: integer(stats.onSaleCount) },
    { label: 'Free', value: integer(stats.freeCount) },
    { label: 'Linux support', value: integer(linux) },
  ]
  return (
    <div className="stat-strip" aria-label="Dataset summary">
      {items.map((item) => (
        <div key={item.label} className="stat-strip-item">
          <strong>{item.value}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  )
}

export const RESET_KEYS = ['q', 'type', 'genre', 'os', 'price', 'from', 'to', 'minPrice', 'maxPrice', 'minRating', 'minReviews', 'minDiscount', 'lang', 'dev', 'pub', 'tag', 'series', 'feature', 'age', 'sort', 'dir']

export function Catalog({ products, stats, snapshotDate }: { products: Product[]; stats: Stats; snapshotDate: string }) {
  const { params, setParams } = useRoute()
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    document.title = 'Catalog - GOG Data'
  }, [])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const rawFilters = useMemo(() => filtersFromParams(params), [params])
  const deferredQuery = useDeferredValue(rawFilters.q)
  const filters = useMemo(() => ({ ...rawFilters, q: deferredQuery }), [rawFilters, deferredQuery])
  const filtered = useFiltered(products, filters)

  const genreOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const product of products) {
      for (const genre of new Set(product.genres)) counts.set(genre, (counts.get(genre) || 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 80)
  }, [products])

  const advancedQuery = params.toString()

  return (
    <div className="container">
      <div className="page-header">
        <h1>Catalog</h1>
        <p className="muted-line">{integer(stats.productCount)} products in the {snapshotDate || 'latest'} snapshot</p>
      </div>

      <StatStrip stats={stats} />

      <div className="filter-bar">
        <div className="search-input-wrap">
          <label htmlFor="catalog-search" className="visually-hidden">Search</label>
          <Search className="search-icon" size={16} aria-hidden="true" />
          <input
            id="catalog-search"
            ref={inputRef}
            type="search"
            value={rawFilters.q}
            onChange={(event) => setParams({ q: event.target.value || undefined })}
            placeholder="Search titles, developers, genres"
          />
          <kbd className="key-hint" aria-hidden="true">/</kbd>
        </div>
        <label className="filter-field">
          <span>Type</span>
          <select value={rawFilters.type} onChange={(event) => setParams({ type: event.target.value || undefined })}>
            <option value="">All types</option>
            <option value="game">Games</option>
            <option value="pack">Packs</option>
            <option value="dlc">DLC</option>
            <option value="extras">Extras</option>
          </select>
        </label>
        <label className="filter-field">
          <span>Genre</span>
          <select value={rawFilters.genre} onChange={(event) => setParams({ genre: event.target.value || undefined })}>
            <option value="">All genres</option>
            {genreOptions.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
          </select>
        </label>
        <label className="filter-field">
          <span>Platform</span>
          <select value={rawFilters.os[0] || ''} onChange={(event) => setParams({ os: event.target.value || undefined })}>
            <option value="">Any platform</option>
            <option value="windows">Windows</option>
            <option value="macos">macOS</option>
            <option value="linux">Linux</option>
          </select>
        </label>
        <label className="filter-field">
          <span>Price</span>
          <select value={rawFilters.price} onChange={(event) => setParams({ price: event.target.value || undefined })}>
            <option value="">Any price</option>
            <option value="deals">Discounted</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="coming">Coming soon</option>
          </select>
        </label>
        <Link className="more-filters" to={`/advanced${advancedQuery ? `?${advancedQuery}` : ''}`}>More filters</Link>
      </div>

      <ResultsToolbar count={filtered.length} query={rawFilters.q} />
      <ResultsList
        products={filtered}
        query={rawFilters.q}
        resetFilters={() => setParams(Object.fromEntries(RESET_KEYS.map((key) => [key, undefined])))}
      />
    </div>
  )
}
