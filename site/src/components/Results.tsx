import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, LayoutGrid, Table2 } from 'lucide-react'
import type { Product } from '../data'
import { integer } from '../data'
import { useRoute } from '../router'
import type { Filters } from '../search'
import { SORTS, applyFilters, resolveSort } from '../search'
import { ProductCard } from './ProductCard'
import { ProductTable } from './ProductTable'

const PAGE_SIZE = 24

export function useFiltered(products: Product[], filters: Filters): Product[] {
  return useMemo(() => applyFilters(products, filters), [products, filters])
}

export function ResultsToolbar({ count, query }: { count: number; query: string }) {
  const { params, setParams } = useRoute()
  const view = params.get('view') === 'table' ? 'table' : 'grid'
  const { key, dir } = resolveSort({ q: query, sort: params.get('sort') || '', dir: params.get('dir') || '' })

  return (
    <div className="results-toolbar">
      <span className="results-count">{integer(count)} matching products</span>
      <div className="toolbar-controls">
        <label className="sort-control">
          <span className="visually-hidden">Sort order</span>
          <select
            aria-label="Sort"
            value={key}
            onChange={(event) => setParams({ sort: event.target.value, dir: undefined })}
          >
            {SORTS.filter((entry) => !entry.needsQuery || query.trim()).map((entry) => (
              <option key={entry.key} value={entry.key}>{entry.label}</option>
            ))}
          </select>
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
            onClick={() => setParams({ view: undefined })}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            className={view === 'table' ? 'active' : ''}
            title="Table view"
            aria-label="Table view"
            aria-pressed={view === 'table'}
            onClick={() => setParams({ view: 'table' })}
          >
            <Table2 size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

export function ResultsList({ products, query, resetFilters }: { products: Product[]; query: string; resetFilters?: () => void }) {
  const { params } = useRoute()
  const view = params.get('view') === 'table' ? 'table' : 'grid'
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const paramKey = params.toString()
  const previousKey = useRef(paramKey)

  useEffect(() => {
    if (previousKey.current !== paramKey) {
      previousKey.current = paramKey
      setVisibleCount(PAGE_SIZE)
    }
  }, [paramKey])

  if (!products.length) {
    return (
      <div className="empty-state">
        <p>No products match the current filters.</p>
        {resetFilters ? <button type="button" className="button secondary" onClick={resetFilters}>Reset filters</button> : null}
      </div>
    )
  }

  const visible = products.slice(0, visibleCount)

  return (
    <>
      {view === 'grid' ? (
        <section className="product-grid" aria-label="Products">
          {visible.map((product) => <ProductCard key={product.id} product={product} />)}
        </section>
      ) : (
        <ProductTable products={visible} query={query} />
      )}
      {visibleCount < products.length ? (
        <div className="load-more-wrap">
          <button className="button secondary" type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
            Show more
          </button>
        </div>
      ) : null}
    </>
  )
}
