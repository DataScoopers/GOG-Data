import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { Product } from '../data'
import { integer, money, typeLabel } from '../data'
import { Link, useRoute } from '../router'
import { CoverImage } from './ProductCard'
import type { SortKey } from '../search'
import { resolveSort, sortDef } from '../search'
import { PlatformIcons } from './PlatformIcons'

interface Column {
  key: SortKey | null
  label: string
  numeric?: boolean
  className?: string
}

const COLUMNS: Column[] = [
  { key: 'title', label: 'Title', className: 'col-title' },
  { key: null, label: 'Type', className: 'col-type' },
  { key: 'price', label: 'Price', numeric: true },
  { key: 'discount', label: 'Discount', numeric: true, className: 'col-discount' },
  { key: 'rating', label: 'Rating', numeric: true },
  { key: 'reviews', label: 'Reviews', numeric: true, className: 'col-reviews' },
  { key: 'release', label: 'Release', numeric: true },
  { key: null, label: 'Platforms', className: 'col-platforms' },
  { key: null, label: 'Developer', className: 'col-developer' },
]

export function ProductTable({ products, query }: { products: Product[]; query: string }) {
  const { params, setParams } = useRoute()
  const sortParam = params.get('sort') || ''
  const dirParam = params.get('dir') || ''
  const { key: activeKey, dir: activeDir } = resolveSort({ q: query, sort: sortParam, dir: dirParam })

  const clickSort = (key: SortKey) => {
    if (key === activeKey) {
      setParams({ sort: key, dir: activeDir === 'asc' ? 'desc' : 'asc' })
    } else {
      setParams({ sort: key, dir: undefined })
    }
  }

  return (
    <div className="table-wrap">
      <table className="product-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => {
              const active = column.key !== null && column.key === activeKey
              return (
                <th
                  key={column.label}
                  className={[column.numeric ? 'num' : '', column.className || ''].join(' ').trim()}
                  aria-sort={active ? (activeDir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {column.key === null ? (
                    column.label
                  ) : (
                    <button className={`sort-button${active ? ' active' : ''}`} type="button" onClick={() => clickSort(column.key as SortKey)}>
                      {column.label}
                      {active ? (
                        activeDir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                      ) : (
                        <ArrowUpDown size={13} className="sort-faint" />
                      )}
                    </button>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td className="col-title">
                <div className="table-title">
                  {product.cover ? (
                    <CoverImage product={product} width={30} height={40} />
                  ) : (
                    <span className="table-cover-fallback" aria-hidden="true">{product.title.slice(0, 1)}</span>
                  )}
                  <div>
                    <Link to={`/product/${product.id}`} className="table-link"><strong>{product.title}</strong></Link>
                    <span>{product.seriesName || product.slug}</span>
                  </div>
                </div>
              </td>
              <td className="col-type"><Link className="cell-link" to={`/?type=${product.type}`}>{typeLabel(product.type)}</Link></td>
              <td className="num">
                <strong className="table-price">{money(product.price)}</strong>
                {product.discount ? <span className="discount-badge inline">-{product.discount}%</span> : null}
              </td>
              <td className="num col-discount">{product.discount ? `${product.discount}%` : '-'}</td>
              <td className="num">{product.rating === null ? '-' : product.rating.toFixed(1)}</td>
              <td className="num col-reviews">{product.reviews ? integer(product.reviews) : '-'}</td>
              <td className="num">{product.releaseDate || 'Unknown'}</td>
              <td className="col-platforms"><PlatformIcons product={product} /></td>
              <td className="col-developer">{product.developers.length ? product.developers.slice(0, 2).map((dev, index) => (
                <span key={dev}>{index > 0 ? ', ' : ''}<Link className="cell-link" to={`/advanced?dev=${encodeURIComponent(dev)}`}>{dev}</Link></span>
              )) : 'Unknown'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function defaultDirLabel(key: string): string {
  return sortDef(key).defaultDir
}
