import { useEffect, useState } from 'react'
import { ArrowLeft, ExternalLink, LifeBuoy, MessageSquare, Monitor } from 'lucide-react'
import { SiApple, SiGogdotcom, SiLinux, SiPcgamingwiki, SiProtondb } from '@icons-pack/react-simple-icons'
import type { PricePoint, Product } from '../data'
import { dateText, integer, loadPriceHistory, money, sizeText, typeLabel } from '../data'
import { PriceHistoryChart } from './charts'

function ListLine({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null
  return (
    <div className="detail-line">
      <span>{label}</span>
      <strong>{values.join(', ')}</strong>
    </div>
  )
}

function PlatformIcons({ product }: { product: Product }) {
  return (
    <span className="platform-icons" aria-label="Supported platforms">
      {product.windows ? <span title="Windows"><Monitor size={17} /></span> : null}
      {product.macos ? <span title="macOS"><SiApple size={16} /></span> : null}
      {product.linux ? <span title="Linux"><SiLinux size={16} /></span> : null}
    </span>
  )
}

export function ProductDetail({ product, onClose }: { product: Product; onClose: () => void }) {
  const [history, setHistory] = useState<PricePoint[] | null>(null)

  useEffect(() => {
    let cancelled = false
    loadPriceHistory().then((rows) => {
      if (!cancelled) setHistory(rows[product.id] || [])
    })
    return () => {
      cancelled = true
    }
  }, [product.id])

  return (
    <article className="product-page">
        <button className="back-button" type="button" onClick={onClose}>
          <ArrowLeft size={17} strokeWidth={2.2} />
          Back to catalog
        </button>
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

        <section className="detail-section" aria-label="Price history">
          <div className="detail-section-heading">
            <h3>Price history</h3>
            {history?.length ? <span>{history.length} snapshots</span> : null}
          </div>
          {history === null ? <p className="muted-text">Loading price history.</p> : <PriceHistoryChart rows={history} />}
          {history?.length === 1 ? <p className="muted-text small">Collection starts with the first recorded snapshot. Weekly runs add more points.</p> : null}
        </section>

        <dl className="detail-grid">
          <div><dt>Release</dt><dd>{dateText(product.releaseDate)}</dd></div>
          <div><dt>GOG release</dt><dd>{dateText(product.storeReleaseDate)}</dd></div>
          <div><dt>Status</dt><dd>{product.releaseStatus || product.state || 'Unknown'}</dd></div>
          <div><dt>Series</dt><dd>{product.seriesName || 'None listed'}</dd></div>
          <div><dt>Rating</dt><dd>{product.rating === null ? 'Unrated' : `${product.rating.toFixed(1)} from ${integer(product.reviews)} reviews`}</dd></div>
          <div><dt>Download size</dt><dd>{sizeText(product.sizeMb)}</dd></div>
          <div><dt>Platforms</dt><dd><PlatformIcons product={product} /></dd></div>
          <div><dt>In development</dt><dd>{product.inDevelopment ? 'Yes' : 'No'}</dd></div>
          <div><dt>Age ratings</dt><dd>{product.ageRatings.length ? <span className="rating-badges">{product.ageRatings.map((rating) => <span key={rating}>{rating}</span>)}</span> : 'Unknown'}</dd></div>
          <div><dt>Languages</dt><dd>{product.languages.length ? product.languages.join(', ') : 'Unknown'}</dd></div>
        </dl>
        <ListLine label="Developers" values={product.developers} />
        <ListLine label="Publishers" values={product.publishers} />
        <ListLine label="Genres" values={product.genres} />
        <ListLine label="Tags" values={product.tags} />
        <ListLine label="Features" values={product.features} />
        <ListLine label="Technologies" values={product.technologies} />

        {product.requirements.length ? (
          <section className="detail-section">
            <div className="detail-section-heading">
              <h3>System requirements</h3>
              <span>{product.requirements.length} entries</span>
            </div>
            <div className="requirement-list">
              {product.requirements.slice(0, 6).map((requirement, index) => (
                <div className="requirement" key={`${requirement.os}-${requirement.type}-${index}`}>
                  <strong>{requirement.os} · {requirement.type}</strong>
                  <p>{requirement.text}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {product.additionalRequirements ? (
          <section className="detail-section">
            <div className="detail-section-heading">
              <h3>Additional requirements</h3>
            </div>
            <p className="plain-copy">{product.additionalRequirements}</p>
          </section>
        ) : null}

        <div className="detail-actions">
          <a className="store-link" href={product.url} target="_blank" rel="noreferrer">
            <SiGogdotcom size={16} />
            GOG store
            <ExternalLink size={15} />
          </a>
          {product.pcGamingWikiUrl ? (
            <a className="icon-button" href={product.pcGamingWikiUrl} target="_blank" rel="noreferrer" title="Open PCGamingWiki match" aria-label="Open PCGamingWiki match">
              <SiPcgamingwiki size={18} />
            </a>
          ) : null}
          {product.protonDbUrl ? (
            <a className="icon-button" href={product.protonDbUrl} target="_blank" rel="noreferrer" title="Search ProtonDB" aria-label="Search ProtonDB">
              <SiProtondb size={18} />
            </a>
          ) : null}
          {product.supportUrl ? (
            <a className="icon-button" href={product.supportUrl} target="_blank" rel="noreferrer" title="GOG support" aria-label="GOG support">
              <LifeBuoy size={19} />
            </a>
          ) : null}
          {product.forumUrl ? (
            <a className="icon-button" href={product.forumUrl} target="_blank" rel="noreferrer" title="GOG forum" aria-label="GOG forum">
              <MessageSquare size={19} />
            </a>
          ) : null}
        </div>
    </article>
  )
}
