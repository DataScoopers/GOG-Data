import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { ExternalLink, LifeBuoy, MessageSquare } from 'lucide-react'
import { SiGogdotcom, SiPcgamingwiki, SiProtondb } from '@icons-pack/react-simple-icons'
import type { PricePoint, Product, Stats } from '../data'
import { integer, loadPriceHistory, money, sizeText, typeLabel } from '../data'
import { Link, useRoute } from '../router'
import { AgeBadge } from '../components/AgeBadge'
import { PlatformIcons } from '../components/PlatformIcons'
import { languageName } from '../lang'

const PriceHistoryChart = lazy(() => import('../components/PriceHistoryChart'))

function statusLabel(status: string | null): string | null {
  if (!status || status === 'default') return null
  if (status === 'coming-soon') return 'Coming soon'
  if (status === 'early-access') return 'Early access'
  if (status === 'preorder') return 'Preorder'
  if (status === 'in-development') return 'In development'
  return status
}

function PriceHistory({ product, stats }: { product: Product; stats: Stats }) {
  const [rows, setRows] = useState<PricePoint[] | null>(null)

  useEffect(() => {
    let cancelled = false
    loadPriceHistory().then((history) => {
      if (!cancelled) setRows(history[product.id] || [])
    })
    return () => {
      cancelled = true
    }
  }, [product.id])

  const firstDate = rows?.length ? rows[0].date : stats.priceHistory.firstDate || 'the first snapshot'

  return (
    <section className="card price-history-card">
      <h2>Price history</h2>
      {rows === null ? (
        <p className="muted-line">Loading price history.</p>
      ) : rows.length >= 2 ? (
        <>
          <div className="price-history-facts">
            <span>Lowest {money(Math.min(...rows.filter((row) => row.price !== null).map((row) => row.price as number)))}</span>
            <span>Highest {money(Math.max(...rows.filter((row) => row.price !== null).map((row) => row.price as number)))}</span>
            <span>{rows.length} snapshots</span>
          </div>
          <Suspense fallback={<div className="price-history-chart loading" />}>
            <PriceHistoryChart rows={rows} />
          </Suspense>
        </>
      ) : (
        <>
          <div className="price-history-facts">
            <span>Recorded price {rows.length && rows[0].price !== null ? money(rows[0].price) : money(product.price)}{rows.length ? ` on ${rows[0].date}` : ''}</span>
            <span>Base price {money(product.basePrice)}</span>
            <span>Discount {product.discount ? `${product.discount}%` : 'None'}</span>
          </div>
          <p className="muted-line">Weekly snapshots add points here. History began on {firstDate}.</p>
        </>
      )}
    </section>
  )
}

function ChipGroup({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <section className="chip-group">
      <h2>{title}</h2>
      <div className="chips">
        {items.map((item) => <span key={item} className="chip">{item}</span>)}
      </div>
    </section>
  )
}

function Requirements({ product }: { product: Product }) {
  if (!product.requirements.length && !product.additionalRequirements) return null
  const groups = new Map<string, { minimum: string[]; recommended: string[] }>()
  for (const requirement of product.requirements) {
    const osName = requirement.os === 'windows' ? 'Windows' : (requirement.os === 'macos' || requirement.os === 'osx') ? 'macOS' : requirement.os === 'linux' ? 'Linux' : requirement.os
    if (!groups.has(osName)) groups.set(osName, { minimum: [], recommended: [] })
    const group = groups.get(osName)!
    if (requirement.type === 'recommended') group.recommended.push(requirement.text)
    else group.minimum.push(requirement.text)
  }
  return (
    <section className="chip-group">
      <h2>System requirements</h2>
      <div className="requirements-grid">
        {[...groups.entries()].map(([osName, group]) => (
          <div key={osName} className="card requirement-card">
            <h3>{osName}</h3>
            {group.minimum.map((text, index) => (
              <div key={`min-${index}`} className="requirement-block">
                <h4>Minimum</h4>
                <p>{text}</p>
              </div>
            ))}
            {group.recommended.map((text, index) => (
              <div key={`rec-${index}`} className="requirement-block">
                <h4>Recommended</h4>
                <p>{text}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
      {product.additionalRequirements ? (
        <div className="requirement-notes">
          <h3>Additional notes</h3>
          <p>{product.additionalRequirements}</p>
        </div>
      ) : null}
    </section>
  )
}

export function ProductPage({ products, stats, id }: { products: Product[]; stats: Stats; id: number }) {
  useRoute()
  const product = products.find((entry) => entry.id === id) || null

  useEffect(() => {
    document.title = product ? `${product.title} - GOG Data` : 'Product not found - GOG Data'
  }, [product])

  if (!product) {
    return (
      <div className="container narrow-state">
        <h1>Product not found</h1>
        <p className="muted-line">This product id is not in the current snapshot.</p>
        <Link to="/" className="button secondary">Back to catalog</Link>
      </div>
    )
  }

  const status = statusLabel(product.releaseStatus)
  const languageNames = product.languages.map((code) => languageName(code))

  const facts: Array<{ label: string; value: string }> = [
    { label: 'Release date', value: product.releaseDate || 'Unknown' },
    { label: 'GOG release date', value: product.storeReleaseDate || 'Unknown' },
    { label: 'Rating', value: product.rating === null ? 'Unrated' : `${product.rating.toFixed(1)} from ${integer(product.reviews)} reviews` },
    { label: 'Download size', value: sizeText(product.sizeMb) },
    { label: 'Languages', value: product.languages.length ? `${product.languages.length}` : 'Unknown' },
    { label: 'Series', value: product.seriesName || 'None' },
  ]

  const links: Array<{ url: string | null; label: string; icon: ReactNode }> = [
    { url: product.pcGamingWikiUrl, label: 'PCGamingWiki', icon: <SiPcgamingwiki size={16} /> },
    { url: product.protonDbUrl, label: 'ProtonDB', icon: <SiProtondb size={16} /> },
    { url: product.supportUrl, label: 'GOG support', icon: <LifeBuoy size={16} /> },
    { url: product.forumUrl, label: 'GOG forum', icon: <MessageSquare size={16} /> },
  ]

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Catalog</Link>
        <span aria-hidden="true"> / </span>
        <span>{product.title}</span>
      </nav>

      <div className="product-layout">
        <aside className="product-aside">
          <div className="product-cover">
            {product.cover ? (
              <img src={product.cover} alt={`${product.title} cover`} referrerPolicy="no-referrer" width={280} height={373} />
            ) : (
              <span className="cover-fallback large" aria-hidden="true">{product.title.slice(0, 1)}</span>
            )}
          </div>
          <div className="card purchase-panel">
            <div className="purchase-prices">
              <strong className="price large">{money(product.price)}</strong>
              {product.discount && product.basePrice !== null ? (
                <>
                  <span className="base-price">{money(product.basePrice)}</span>
                  <span className="discount-badge inline">-{product.discount}%</span>
                </>
              ) : null}
            </div>
            <a className="button primary full" href={product.url} target="_blank" rel="noreferrer">
              <SiGogdotcom size={16} aria-hidden="true" />
              View on GOG
              <ExternalLink size={14} aria-hidden="true" />
            </a>
            <ul className="link-list">
              {links.filter((link) => link.url).map((link) => (
                <li key={link.label}>
                  <a href={link.url as string} target="_blank" rel="noreferrer">
                    {link.icon}
                    <span>{link.label}</span>
                    <ExternalLink size={12} aria-hidden="true" className="link-external" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="product-main">
          <h1>{product.title}</h1>
          <p className="product-byline">
            <span className="muted-label">Developers</span> {product.developers.join(', ') || 'Unknown'}
            <span className="muted-label">Publishers</span> {product.publishers.join(', ') || 'Unknown'}
          </p>
          <div className="meta-chips">
            <span className="chip">{typeLabel(product.type)}</span>
            {status ? <span className="chip accent">{status}</span> : null}
            <PlatformIcons product={product} size={16} />
            {product.ageRatings.map((rating) => <AgeBadge key={rating} rating={rating} />)}
          </div>

          <dl className="facts-grid">
            {facts.map((fact) => (
              <div key={fact.label} className="fact">
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>

          <PriceHistory product={product} stats={stats} />

          <ChipGroup title="Genres" items={product.genres} />
          <ChipGroup title="Tags" items={product.tags} />
          <ChipGroup title="Features" items={product.features} />
          <ChipGroup title="Technologies" items={product.technologies} />

          {languageNames.length ? (
            <section className="chip-group">
              <h2>Languages</h2>
              <p className="language-list">{languageNames.join(', ')}</p>
            </section>
          ) : null}

          <Requirements product={product} />
        </div>
      </div>
    </div>
  )
}
