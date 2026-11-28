import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { Search } from 'lucide-react'
import type { Product, Stats } from '../data'
import { integer } from '../data'
import { Link, useRoute } from '../router'
import { filtersFromParams } from '../search'
import { ResultsList, ResultsToolbar, useFiltered } from '../components/Results'
import { FilterChips } from '../components/FilterChips'
import { Select } from '../components/Select'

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

export const RESET_KEYS = ['q', 'type', 'genre', 'os', 'price', 'from', 'to', 'minPrice', 'maxPrice', 'minRating', 'minReviews', 'minDiscount', 'lang', 'dev', 'pub', 'tag', 'series', 'feature', 'tech', 'age', 'sort', 'dir']

export function useRestoreScroll() {
  useEffect(() => {
    const state = window.history.state as { scrollY?: number } | null
    if (state && typeof state.scrollY === 'number' && state.scrollY > 0) {
      const target = state.scrollY
      const timer = window.setTimeout(() => window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior }), 50)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [])

  useEffect(() => {
    let frame = 0
    const save = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const state = { ...(window.history.state || {}), scrollY: window.scrollY }
        window.history.replaceState(state, '')
      })
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])
}

function presets(snapshotDate: string): Array<{ label: string; to: string; active: (params: URLSearchParams) => boolean }> {
  const end = snapshotDate ? new Date(`${snapshotDate}T00:00:00Z`) : new Date()
  const start = new Date(end.getTime() - 90 * 24 * 3600 * 1000)
  const from = start.toISOString().slice(0, 10)
  const to = end.toISOString().slice(0, 10)
  return [
    { label: 'On sale', to: '/?price=deals', active: (params) => params.get('price') === 'deals' },
    { label: 'Free', to: '/?price=free', active: (params) => params.get('price') === 'free' },
    { label: 'Top rated', to: '/?minRating=4.5&minReviews=500', active: (params) => params.get('minRating') === '4.5' && params.get('minReviews') === '500' },
    { label: 'New releases', to: `/?from=${from}&to=${to}`, active: (params) => params.get('from') === from && params.get('to') === to },
    { label: 'Linux', to: '/?os=linux', active: (params) => params.get('os') === 'linux' },
    { label: 'Coming soon', to: '/?price=coming', active: (params) => params.get('price') === 'coming' },
  ]
}

export function Catalog({ products, stats, snapshotDate }: { products: Product[]; stats: Stats; snapshotDate: string }) {
  const { params, setParams } = useRoute()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    document.title = 'GOG Data'
  }, [])

  useRestoreScroll()

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const target = event.target as HTMLElement | null
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
        event.preventDefault()
        inputRef.current?.focus()
      }
      if (event.key === 'Escape' && event.target === inputRef.current) {
        setParams({ q: undefined })
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [setParams])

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
  const initialVisible = (window.history.state as { visibleCount?: number } | null)?.visibleCount

  return (
    <div className="container">
      <div className="page-header">
        <h1 ref={headingRef} tabIndex={-1} id="page-heading">Catalog</h1>
        <p className="muted-line">{integer(stats.productCount)} products in the {snapshotDate || 'latest'} snapshot</p>
      </div>

      <StatStrip stats={stats} />

      <nav className="preset-row catalog-presets" aria-label="Quick filters">
        {presets(snapshotDate).map((preset) => (
          <Link key={preset.label} to={preset.to} className={`chip-button${preset.active(params) ? ' active' : ''}`}>
            {preset.label}
          </Link>
        ))}
      </nav>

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
          <Select value={rawFilters.type} onChange={(event) => setParams({ type: event.target.value || undefined })}>
            <option value="">All types</option>
            <option value="game">Games</option>
            <option value="pack">Packs</option>
            <option value="dlc">DLC</option>
            <option value="extras">Extras</option>
          </Select>
        </label>
        <label className="filter-field">
          <span>Genre</span>
          <Select value={rawFilters.genre} onChange={(event) => setParams({ genre: event.target.value || undefined })}>
            <option value="">All genres</option>
            {genreOptions.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
          </Select>
        </label>
        <label className="filter-field">
          <span>Platform</span>
          <Select value={rawFilters.os[0] || ''} onChange={(event) => setParams({ os: event.target.value || undefined })}>
            <option value="">Any platform</option>
            <option value="windows">Windows</option>
            <option value="macos">macOS</option>
            <option value="linux">Linux</option>
          </Select>
        </label>
        <label className="filter-field">
          <span>Price</span>
          <Select value={rawFilters.price} onChange={(event) => setParams({ price: event.target.value || undefined })}>
            <option value="">Any price</option>
            <option value="deals">Discounted</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="coming">Coming soon</option>
          </Select>
        </label>
        <Link className="more-filters" to={`/advanced${advancedQuery ? `?${advancedQuery}` : ''}`}>More filters</Link>
      </div>

      <FilterChips filters={rawFilters} />

      <div id="results">
        <ResultsToolbar count={filtered.length} query={rawFilters.q} rows={filtered} />
        <ResultsList
          products={filtered}
          query={rawFilters.q}
          initialVisible={initialVisible}
          resetFilters={() => setParams(Object.fromEntries(RESET_KEYS.map((key) => [key, undefined])))}
        />
      </div>
    </div>
  )
}
