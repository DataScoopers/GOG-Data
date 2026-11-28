import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Dices, Download, LayoutGrid, Table2 } from 'lucide-react'
import type { Product } from '../data'
import { integer } from '../data'
import { useRoute, navigate } from '../router'
import type { Filters } from '../search'
import { SORTS, applyFilters, resolveSort } from '../search'
import { ProductCard } from './ProductCard'
import { ProductTable } from './ProductTable'
import { Select } from './Select'

const PAGE_SIZE = 24
const VIEW_KEY = 'gog-data-view'

export function storedView(): 'grid' | 'table' {
  try {
    return window.localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'grid'
  } catch {
    return 'grid'
  }
}

export function currentView(params: URLSearchParams): 'grid' | 'table' {
  const param = params.get('view')
  if (param === 'table' || param === 'grid') return param
  return storedView()
}

export function useFiltered(products: Product[], filters: Filters): Product[] {
  const filterKey = JSON.stringify(filters)
  return useMemo(() => applyFilters(products, filters), [products, filterKey])
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

export function downloadCsv(rows: Product[]) {
  const header = 'id,title,type,price_usd,base_price_usd,discount_percent,rating,reviews,release_date,windows,macos,linux,developers,publishers,genres,url'
  const dollars = (cents: number | null) => cents === null ? '' : (cents / 100).toFixed(2)
  const lines = rows.map((product) => [
    product.id,
    csvCell(product.title),
    product.type,
    dollars(product.price),
    dollars(product.basePrice),
    product.discount ?? '',
    product.rating ?? '',
    product.reviews,
    product.releaseDate || '',
    product.windows ? 1 : 0,
    product.macos ? 1 : 0,
    product.linux ? 1 : 0,
    csvCell(product.developers.join('; ')),
    csvCell(product.publishers.join('; ')),
    csvCell(product.genres.join('; ')),
    product.url,
  ].join(','))
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'gog-data-results.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

export function ResultsToolbar({ count, query, rows }: { count: number; query: string; rows: Product[] }) {
  const { params, setParams } = useRoute()
  const view = currentView(params)
  const { key, dir } = resolveSort({ q: query, sort: params.get('sort') || '', dir: params.get('dir') || '' })

  const pickRandom = () => {
    if (!rows.length) return
    const product = rows[Math.floor(Math.random() * rows.length)]
    navigate(`/product/${product.id}`)
  }

  return (
    <div className="results-toolbar">
      <span className="results-count">{integer(count)} matching products</span>
      <div className="toolbar-controls">
        <button
          className="icon-button bordered"
          type="button"
          title="Open a random result"
          aria-label="Open a random result"
          onClick={pickRandom}
        >
          <Dices size={16} />
        </button>
        <button
          className="icon-button bordered"
          type="button"
          title="Download these results as CSV"
          aria-label="Download these results as CSV"
          onClick={() => downloadCsv(rows)}
        >
          <Download size={16} />
        </button>
        <label className="sort-control">
          <span className="visually-hidden">Sort order</span>
          <Select
            aria-label="Sort"
            value={key}
            onChange={(event) => setParams({ sort: event.target.value, dir: undefined })}
          >
            {SORTS.filter((entry) => !entry.needsQuery || query.trim()).map((entry) => (
              <option key={entry.key} value={entry.key}>{entry.label}</option>
            ))}
          </Select>
        </label>
        <button
          className="icon-button bordered"
          type="button"
          title={dir === 'asc' ? 'Ascending, click for descending' : 'Descending, click for ascending'}
          aria-label={dir === 'asc' ? 'Ascending, click for descending' : 'Descending, click for ascending'}
          onClick={() => setParams({ dir: dir === 'asc' ? 'desc' : 'asc' })}
        >
          {dir === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
        </button>
        <div className="segmented" role="group" aria-label="Result view">
          <button
            type="button"
            className={view === 'grid' ? 'active' : ''}
            title="Grid view"
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => { window.localStorage.setItem(VIEW_KEY, 'grid'); setParams({ view: undefined }) }}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            className={view === 'table' ? 'active' : ''}
            title="Table view"
            aria-label="Table view"
            aria-pressed={view === 'table'}
            onClick={() => { window.localStorage.setItem(VIEW_KEY, 'table'); setParams({ view: 'table' }) }}
          >
            <Table2 size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

export const RESULTS_STATE_KEY = 'visibleCount'

export function ResultsList({ products, query, resetFilters, initialVisible }: { products: Product[]; query: string; resetFilters?: () => void; initialVisible?: number }) {
  const { params } = useRoute()
  const view = currentView(params)
  const [visibleCount, setVisibleCount] = useState(initialVisible && initialVisible > PAGE_SIZE ? Math.ceil(initialVisible / PAGE_SIZE) * PAGE_SIZE : PAGE_SIZE)
  const [columns, setColumns] = useState(1)
  const gridRef = useRef<HTMLElement | null>(null)
  const paramKey = params.toString()
  const previousKey = useRef(paramKey)
  const firstRender = useRef(true)

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (previousKey.current !== paramKey) {
      previousKey.current = paramKey
      setVisibleCount(PAGE_SIZE)
    }
  }, [paramKey])

  useEffect(() => {
    const state = { ...(window.history.state || {}), visibleCount }
    window.history.replaceState(state, '')
  }, [visibleCount])

  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid || view !== 'grid') return undefined
    const measure = () => {
      const tracks = window.getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean)
      if (tracks.length) setColumns(tracks.length)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(grid)
    return () => observer.disconnect()
  }, [view, products.length === 0])

  if (!products.length) {
    return (
      <div className="empty-state">
        <p>No products match the current filters.</p>
        {resetFilters ? <button type="button" className="button secondary" onClick={resetFilters}>Reset filters</button> : null}
      </div>
    )
  }

  const step = columns * Math.max(1, Math.ceil(PAGE_SIZE / columns))
  const effective = view === 'grid' ? Math.min(products.length, Math.ceil(visibleCount / columns) * columns) : Math.min(products.length, visibleCount)
  const visible = products.slice(0, effective)

  return (
    <>
      {view === 'grid' ? (
        <section className="product-grid" aria-label="Products" ref={gridRef}>
          {visible.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
        </section>
      ) : (
        <ProductTable products={visible} query={query} />
      )}
      {effective < products.length ? (
        <div className="load-more-wrap">
          <button className="button secondary" type="button" onClick={() => setVisibleCount((count) => count + step)}>
            Show more
          </button>
        </div>
      ) : null}
    </>
  )
}

