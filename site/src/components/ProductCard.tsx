import type { Product } from '../data'
import { integer, money, typeLabel } from '../data'

export function ProductCard({ product, onSelect }: { product: Product; onSelect: (product: Product) => void }) {
  return (
    <button className="product-card" type="button" onClick={() => onSelect(product)}>
      <span className="cover-wrap">
        {product.cover ? (
          <img src={product.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <span className="cover-fallback">{product.title.slice(0, 1)}</span>
        )}
        {product.discount ? <span className="discount-badge">-{product.discount}%</span> : null}
      </span>
      <span className="product-info">
        <span className="product-title">{product.title}</span>
        <span className="product-meta">
          {typeLabel(product.type)}
          {product.releaseDate ? ` · ${product.releaseDate.slice(0, 4)}` : ''}
        </span>
        <span className="product-submeta">{product.developers.slice(0, 2).join(', ') || 'Unknown developer'}</span>
        <span className="card-bottom">
          <span className="price">{money(product.price)}</span>
          {product.rating !== null ? (
            <span className="rating">{product.rating.toFixed(1)} · {integer(product.reviews)} reviews</span>
          ) : (
            <span className="rating muted">Unrated</span>
          )}
        </span>
      </span>
    </button>
  )
}
