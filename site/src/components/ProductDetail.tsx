import type { Product } from '../data'
import { dateText, integer, money, sizeText, typeLabel } from '../data'

function ListLine({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null
  return (
    <div className="detail-line">
      <span>{label}</span>
      <strong>{values.join(', ')}</strong>
    </div>
  )
}

export function ProductDetail({ product, onClose }: { product: Product; onClose: () => void }) {
  return (
    <div className="detail-backdrop" role="presentation" onClick={onClose}>
      <aside className="detail-panel" role="dialog" aria-modal="true" aria-label={product.title} onClick={(event) => event.stopPropagation()}>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close product details">×</button>
        <div className="detail-hero">
          {product.cover ? <img src={product.cover} alt="" referrerPolicy="no-referrer" /> : null}
          <div>
            <span className="eyebrow">{typeLabel(product.type)}</span>
            <h2>{product.title}</h2>
            <p>{product.developers.join(', ') || 'Unknown developer'}</p>
          </div>
        </div>
        <div className="detail-price">
          <div>
            <span>Current price</span>
            <strong>{money(product.price)}</strong>
          </div>
          {product.discount ? <span className="deal-pill">-{product.discount}%</span> : null}
        </div>
        <dl className="detail-grid">
          <div><dt>Release</dt><dd>{dateText(product.releaseDate)}</dd></div>
          <div><dt>GOG release</dt><dd>{dateText(product.storeReleaseDate)}</dd></div>
          <div><dt>Rating</dt><dd>{product.rating === null ? 'Unrated' : `${product.rating.toFixed(1)} from ${integer(product.reviews)} reviews`}</dd></div>
          <div><dt>Download size</dt><dd>{sizeText(product.sizeMb)}</dd></div>
          <div><dt>Windows</dt><dd>{product.windows ? 'Yes' : 'No'}</dd></div>
          <div><dt>macOS</dt><dd>{product.macos ? 'Yes' : 'No'}</dd></div>
          <div><dt>Linux</dt><dd>{product.linux ? 'Yes' : 'No'}</dd></div>
          <div><dt>Languages</dt><dd>{product.languages.length ? product.languages.join(', ') : 'Unknown'}</dd></div>
        </dl>
        <ListLine label="Developers" values={product.developers} />
        <ListLine label="Publishers" values={product.publishers} />
        <ListLine label="Genres" values={product.genres} />
        <ListLine label="Tags" values={product.tags} />
        <a className="store-link" href={product.url} target="_blank" rel="noreferrer">Open GOG store page</a>
      </aside>
    </div>
  )
}
