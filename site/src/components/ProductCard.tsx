import { memo } from 'react'
import { Star } from 'lucide-react'
import type { Product } from '../data'
import { integer, money, typeLabel } from '../data'
import { Link } from '../router'

export function CoverImage({ product, width, height, className, eager }: { product: Product; width: number; height: number; className?: string; eager?: boolean }) {
  if (!product.cover) {
    return <span className="cover-fallback" aria-hidden="true">{product.title.slice(0, 1)}</span>
  }
  return (
    <img
      src={product.cover}
      alt=""
      loading={eager ? undefined : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : undefined}
      referrerPolicy="no-referrer"
      width={width}
      height={height}
      className={className}
    />
  )
}

export const ProductCard = memo(function ProductCard({ product, index }: { product: Product; index?: number }) {
  return (
    <Link className="product-card" to={`/product/${product.id}`}>
      <span className="cover-wrap">
        {product.cover ? (
          <CoverImage product={product} width={168} height={224} eager={index !== undefined && index < 6} />
        ) : (
          <span className="cover-fallback" aria-hidden="true">{product.title.slice(0, 1)}</span>
        )}
        {product.discount ? <span className="discount-badge">-{product.discount}%</span> : null}
      </span>
      <span className="product-info">
        <span className="product-title">{product.title}</span>
        <span className="product-meta">
          {typeLabel(product.type)}{product.releaseDate ? `, ${product.releaseDate.slice(0, 4)}` : ''}
        </span>
        <span className="product-developer">{product.developers.slice(0, 2).join(', ') || 'Unknown developer'}</span>
        <span className="card-bottom">
          <span className="price-row">
            <span className="price">{money(product.price)}</span>
            {product.discount && product.basePrice !== null ? <span className="base-price">{money(product.basePrice)}</span> : null}
          </span>
          {product.rating !== null ? (
            <span className="rating"><Star size={12} aria-hidden="true" /> {product.rating.toFixed(1)} <span className="rating-count">({integer(product.reviews)})</span></span>
          ) : null}
        </span>
      </span>
    </Link>
  )
})
