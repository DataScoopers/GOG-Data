import type { Product } from '../data'
import { integer, money, typeLabel } from '../data'

function platformText(product: Product): string {
  const names = []
  if (product.windows) names.push('Windows')
  if (product.macos) names.push('macOS')
  if (product.linux) names.push('Linux')
  return names.join(', ') || 'Unknown'
}

export function ProductTable({ products, onSelect }: { products: Product[]; onSelect: (product: Product) => void }) {
  return (
    <div className="table-wrap">
      <table className="product-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Type</th>
            <th>Price</th>
            <th>Rating</th>
            <th>Release</th>
            <th>Platforms</th>
            <th>Developer</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} onClick={() => onSelect(product)} tabIndex={0} onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onSelect(product)
            }}>
              <td>
                <div className="table-title">
                  {product.cover ? <img src={product.cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                  <div>
                    <strong>{product.title}</strong>
                    <span>{product.seriesName || product.slug}</span>
                  </div>
                </div>
              </td>
              <td>{typeLabel(product.type)}</td>
              <td>
                <strong className="table-price">{money(product.price)}</strong>
                {product.discount ? <span className="table-discount">-{product.discount}%</span> : null}
              </td>
              <td>{product.rating === null ? 'Unrated' : `${product.rating.toFixed(1)} · ${integer(product.reviews)}`}</td>
              <td>{product.releaseDate || 'Unknown'}</td>
              <td>{platformText(product)}</td>
              <td>{product.developers.slice(0, 2).join(', ') || 'Unknown'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
