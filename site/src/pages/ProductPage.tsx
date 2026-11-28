import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, Copy, ExternalLink, LifeBuoy, MessageSquare, Monitor } from 'lucide-react'
import { SiApple, SiGogdotcom, SiLinux, SiPcgamingwiki, SiProtondb } from '@icons-pack/react-simple-icons'
import type { PricePoint, Product, ProductDetails, Stats } from '../data'
import { integer, loadDetails, loadPriceHistory, money, sizeText, typeLabel } from '../data'
import { Link, navigate, useRoute } from '../router'
import { AgeBadge } from '../components/AgeBadge'
import { languageName } from '../lang'
import { CardScroller } from '../components/CardScroller'
import { ProductCard, CoverImage } from '../components/ProductCard'
import { similarGames } from '../similar'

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
  const priced = rows?.filter((row) => row.price !== null) || []

  return (
    <section className="card price-history-card">
      <h2>Price history</h2>
      {rows === null ? (
        <p className="muted-line">Loading price history.</p>
      ) : rows.length >= 2 ? (
        <>
          <div className="price-history-facts">
            <span>Lowest {money(Math.min(...priced.map((row) => row.price as number)))}</span>
            <span>Highest {money(Math.max(...priced.map((row) => row.price as number)))}</span>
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

function ChipLink({ to, label, title }: { to: string; label: string; title: string }) {
  return (
    <Link className="chip link-chip" to={to} title={title}>
      {label}
    </Link>
  )
}

function ChipGroup({ title, items, buildLink, buildTitle }: { title: string; items: string[]; buildLink: (item: string) => string; buildTitle: (item: string) => string }) {
  if (!items.length) return null
  return (
    <section className="chip-group">
      <h2>{title}</h2>
      <div className="chips">
        {items.map((item) => <ChipLink key={item} to={buildLink(item)} label={item} title={buildTitle(item)} />)}
      </div>
    </section>
  )
}

function Notes({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > 240
  return (
    <div className="requirement-notes">
      <h3>Notes</h3>
      <p className={expanded || !long ? '' : 'clamped'}>{text}</p>
      {long ? (
        <button type="button" className="notes-toggle" onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'Show less' : 'Show more'}
        </button>
      ) : null}
    </div>
  )
}

function Requirements({ details }: { details: ProductDetails | null | undefined }) {
  if (details === undefined) return null
  const requirements = details?.requirements || []
  const additional = details?.additionalRequirements || null
  if (!requirements.length && !additional) return null
  const groups = new Map<string, { minimum: string[]; recommended: string[] }>()
  for (const requirement of requirements) {
    const osName = requirement.os === 'windows' ? 'Windows' : (requirement.os === 'macos' || requirement.os === 'osx') ? 'macOS' : requirement.os === 'linux' ? 'Linux' : requirement.os
    if (!groups.has(osName)) groups.set(osName, { minimum: [], recommended: [] })
    const group = groups.get(osName)!
    if (requirement.type === 'recommended') group.recommended.push(requirement.text)
    else group.minimum.push(requirement.text)
  }
  const entries = [...groups.entries()]
  return (
    <details className="requirements-details">
      <summary>
        <span className="requirements-title">System requirements</span>
        {entries.length ? <span className="requirements-hint">{entries.map(([osName]) => osName).join(', ')}</span> : null}
        <ChevronDown size={16} aria-hidden="true" className="requirements-chevron" />
      </summary>
      <div className="requirements-body">
        {entries.map(([osName, group]) => (
          <div key={osName} className="requirement-os">
            <h3>{osName}</h3>
            <div className="requirement-cols">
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
          </div>
        ))}
        {additional ? <Notes text={additional} /> : null}
      </div>
    </details>
  )
}

function ProductRow({ title, items, viewAll }: { title: string; items: Product[]; viewAll?: { count: number; to: string } }) {
  if (!items.length) return null
  return (
    <section className="chip-group product-row">
      <div className="row-heading">
        <h2>{title}</h2>
        {viewAll ? <Link to={viewAll.to} className="view-all">View all {integer(viewAll.count)}</Link> : null}
      </div>
      <CardScroller label={title}>
        {items.map((item) => (
          <div key={item.id} className="scroller-card">
            <ProductCard product={item} />
          </div>
        ))}
      </CardScroller>
    </section>
  )
}

export function ProductPage({ products, stats, id }: { products: Product[]; stats: Stats; id: number }) {
  useRoute()
  const product = products.find((entry) => entry.id === id) || null
  const [details, setDetails] = useState<ProductDetails | null | undefined>(undefined)
  const [copied, setCopied] = useState(false)
  const [copiedId, setCopiedId] = useState(false)

  useEffect(() => {
    document.title = product ? `${product.title} - GOG Data` : 'Product not found - GOG Data'
  }, [product])

  useEffect(() => {
    let cancelled = false
    setDetails(undefined)
    loadDetails().then((all) => {
      if (!cancelled) setDetails(all[id] || null)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (window.history.length > 1) window.history.back()
      else navigate('/')
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const seriesRow = useMemo(() => {
    if (!product?.seriesName) return { items: [] as Product[], total: 0 }
    const matches = products
      .filter((entry) => entry.id !== product.id && entry.seriesName === product.seriesName)
      .sort((a, b) => (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999'))
    return { items: matches.slice(0, 24), total: matches.length }
  }, [product, products])

  const developerRow = useMemo(() => {
    if (!product || !product.developers.length) return { items: [] as Product[], total: 0 }
    const developer = product.developers[0]
    const matches = products
      .filter((entry) => entry.id !== product.id && entry.developers.includes(developer))
      .sort((a, b) => {
        const rank = (entry: Product) => entry.type === 'game' || entry.type === 'pack' ? 0 : 1
        return rank(a) - rank(b) || b.reviews - a.reviews
      })
    const seriesIds = new Set(seriesRow.items.map((entry) => entry.id))
    const unique = matches.filter((entry) => !seriesIds.has(entry.id))
    const finalList = unique.length ? unique : matches
    if (seriesRow.items.length && unique.length === 0) return { items: [] as Product[], total: 0 }
    return { items: finalList.slice(0, 16), total: matches.length, developer }
  }, [product, products, seriesRow])

  const similar = useMemo(() => {
    if (!product || (product.type !== 'game' && product.type !== 'pack')) return []
    return similarGames(product, products)
  }, [product, products])

  if (!product) {
    return (
      <div className="container narrow-state">
        <h1 id="page-heading" tabIndex={-1}>Product not found</h1>
        <p className="muted-line">This product id is not in the current snapshot.</p>
        <Link to="/" className="button secondary">Back to catalog</Link>
      </div>
    )
  }

  const status = statusLabel(product.releaseStatus)

  const copy = async (text: string, which: 'link' | 'id') => {
    try {
      await navigator.clipboard.writeText(text)
      if (which === 'link') {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1500)
      } else {
        setCopiedId(true)
        window.setTimeout(() => setCopiedId(false), 1500)
      }
    } catch {
      // clipboard unavailable
    }
  }

  const year = product.releaseDate ? product.releaseDate.slice(0, 4) : null

  const facts: Array<{ label: string; value: ReactNode }> = [
    {
      label: 'Release date',
      value: year ? (
        <Link className="cell-link" to={`/advanced?from=${year}-01-01&to=${year}-12-31`} title={`Search games released in ${year}`}>{product.releaseDate}</Link>
      ) : 'Unknown',
    },
    { label: 'GOG release date', value: product.storeReleaseDate || 'Unknown' },
    { label: 'Rating', value: product.rating === null ? 'Unrated' : `${product.rating.toFixed(1)} from ${integer(product.reviews)} reviews` },
    { label: 'Download size', value: sizeText(product.sizeMb) },
    { label: 'Languages', value: product.languages.length ? `${product.languages.length}` : 'Unknown' },
    {
      label: 'Series',
      value: product.seriesName ? (
        <Link className="cell-link" to={`/advanced?series=${encodeURIComponent(product.seriesName)}`} title={`Search the ${product.seriesName} series`}>{product.seriesName}</Link>
      ) : 'None',
    },
    {
      label: 'Product ID',
      value: (
        <span className="fact-copy">
          {product.id}
          <button type="button" className="copy-button" title={copiedId ? 'Copied' : 'Copy product id'} aria-label={copiedId ? 'Copied' : 'Copy product id'} onClick={() => copy(String(product.id), 'id')}>
            <Copy size={13} />
          </button>
        </span>
      ),
    },
  ]

  const links: Array<{ url: string | null; label: string; icon: ReactNode }> = [
    { url: product.pcGamingWikiUrl, label: 'PCGamingWiki', icon: <SiPcgamingwiki size={16} /> },
    { url: product.protonDbUrl, label: 'ProtonDB', icon: <SiProtondb size={16} /> },
    { url: product.supportUrl, label: 'GOG support', icon: <LifeBuoy size={16} /> },
    { url: product.forumUrl, label: 'GOG forum', icon: <MessageSquare size={16} /> },
  ]

  const platformLinks: Array<{ supported: boolean; os: string; label: string; icon: ReactNode }> = [
    { supported: product.windows, os: 'windows', label: 'Windows', icon: <Monitor size={16} /> },
    { supported: product.macos, os: 'macos', label: 'macOS', icon: <SiApple size={16} /> },
    { supported: product.linux, os: 'linux', label: 'Linux', icon: <SiLinux size={16} /> },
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
              <CoverImage product={product} width={280} height={373} eager />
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
          <div className="product-title-row">
            <h1 id="page-heading" tabIndex={-1}>{product.title}</h1>
            <button type="button" className="icon-button" title={copied ? 'Copied' : 'Copy link to this page'} aria-label={copied ? 'Copied' : 'Copy link to this page'} onClick={() => copy(window.location.href, 'link')}>
              <Copy size={17} />
            </button>
          </div>
          <p className="product-byline">
            <span className="muted-label">Developers</span>
            {product.developers.length ? product.developers.map((dev, index) => (
              <span key={dev}>
                <Link className="cell-link" to={`/advanced?dev=${encodeURIComponent(dev)}`} title={`Search games by ${dev}`}>{dev}</Link>
                {index < product.developers.length - 1 ? ',' : ''}
              </span>
            )) : 'Unknown'}
            <span className="muted-label">Publishers</span>
            {product.publishers.length ? product.publishers.map((pub, index) => (
              <span key={pub}>
                <Link className="cell-link" to={`/advanced?pub=${encodeURIComponent(pub)}`} title={`Search games published by ${pub}`}>{pub}</Link>
                {index < product.publishers.length - 1 ? ',' : ''}
              </span>
            )) : 'Unknown'}
          </p>
          <div className="meta-chips">
            <ChipLink to={`/?type=${product.type}`} label={typeLabel(product.type)} title={`Search ${typeLabel(product.type)} products`} />
            {status ? <span className="chip accent">{status}</span> : null}
            {platformLinks.filter((platform) => platform.supported).map((platform) => (
              <Link key={platform.os} className="chip link-chip platform-chip" to={`/?os=${platform.os}`} title={`Search ${platform.label} games`}>
                {platform.icon}
                <span className="visually-hidden">{platform.label}</span>
              </Link>
            ))}
            {product.ageRatings.map((rating) => (
              <Link key={rating} to={`/advanced?age=${encodeURIComponent(rating)}`} title={`Search games rated ${rating}`} className="age-link">
                <AgeBadge rating={rating} />
              </Link>
            ))}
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

          <ChipGroup title="Genres" items={product.genres} buildLink={(item) => `/?genre=${encodeURIComponent(item)}`} buildTitle={(item) => `Search ${item} games`} />
          <ChipGroup title="Tags" items={product.tags} buildLink={(item) => `/advanced?tag=${encodeURIComponent(item)}`} buildTitle={(item) => `Search games tagged ${item}`} />
          <ChipGroup title="Features" items={product.features} buildLink={(item) => `/advanced?feature=${encodeURIComponent(item)}`} buildTitle={(item) => `Search games with ${item}`} />
          <ChipGroup title="Technologies" items={product.technologies} buildLink={(item) => `/advanced?tech=${encodeURIComponent(item)}`} buildTitle={(item) => `Search games using ${item}`} />

          {product.languages.length ? (
            <section className="chip-group">
              <h2>Languages</h2>
              <div className="chips">
                {product.languages.map((code) => (
                  <ChipLink key={code} to={`/advanced?lang=${encodeURIComponent(code)}`} label={languageName(code)} title={`Search games in ${languageName(code)}`} />
                ))}
              </div>
            </section>
          ) : null}

          <Requirements details={details} />

          <ProductRow
            title={`More in ${product.seriesName}`}
            items={product.seriesName ? seriesRow.items : []}
            viewAll={seriesRow.total > seriesRow.items.length ? { count: seriesRow.total, to: `/advanced?series=${encodeURIComponent(product.seriesName || '')}` } : undefined}
          />
          <ProductRow
            title={`More from ${product.developers[0] || ''}`}
            items={product.developers.length ? developerRow.items : []}
            viewAll={developerRow.total > developerRow.items.length ? { count: developerRow.total, to: `/advanced?dev=${encodeURIComponent(product.developers[0] || '')}` } : undefined}
          />
          <ProductRow title="Similar games" items={similar} />
        </div>
      </div>
    </div>
  )
}
