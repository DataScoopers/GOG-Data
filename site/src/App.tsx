import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartColumn, Download, LayoutGrid, Monitor, Moon, Search, SlidersHorizontal, Sun, Table2 } from 'lucide-react'
import { SiGithub, SiGogdotcom } from '@icons-pack/react-simple-icons'
import { loadProducts, compact, integer, money, type Product, type Stats, type CountEntry } from './data'
import { BarChart, PlatformDonut, PriceRatingScatter, ReleaseChart, StatCard } from './components/charts'
import { ProductCard } from './components/ProductCard'
import { ProductDetail } from './components/ProductDetail'
import { ProductTable } from './components/ProductTable'
import { AdvancedSearch } from './components/AdvancedSearch'

type Availability = 'all' | 'deals' | 'free' | 'paid' | 'coming'
type SortMode = 'relevance' | 'popular' | 'newest' | 'price-low' | 'price-high' | 'rating' | 'discount' | 'title'
type ViewMode = 'grid' | 'table' | 'insights'
type ThemePreference = 'auto' | 'light' | 'dark'

const PAGE_SIZE = 24
const THEME_KEY = 'gog-data-theme'

function paramValue(name: string, fallback: string): string {
  return new URLSearchParams(window.location.search).get(name) || fallback
}

function queryScore(product: Product, tokens: string[]): number {
  if (!tokens.length) return 0
  const title = product.title.toLowerCase()
  let score = 0
  for (const token of tokens) {
    if (title.startsWith(token)) score += 8
    else if (title.includes(token)) score += 5
    else if (product.developers.join(' ').toLowerCase().includes(token)) score += 3
    else if (product.publishers.join(' ').toLowerCase().includes(token)) score += 3
    else if (product.genres.join(' ').toLowerCase().includes(token)) score += 2
    else if (product.tags.join(' ').toLowerCase().includes(token)) score += 1
  }
  return score
}

function nullableLast<T>(value: T | null, fallback: number): number {
  return value === null || value === undefined ? fallback : Number(value)
}

function countGenres(products: Product[]): CountEntry[] {
  const counts = new Map<string, number>()
  for (const product of products) {
    for (const genre of new Set(product.genres)) {
      counts.set(genre, (counts.get(genre) || 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 80)
}

function currentPath(): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const path = window.location.pathname.startsWith(base)
    ? window.location.pathname.slice(base.length)
    : window.location.pathname
  return path || '/'
}

function storedTheme(): ThemePreference {
  const value = window.localStorage.getItem(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'auto'
}

function LoadingState() {
  return (
    <main className="page-shell state-shell">
      <div className="loader" />
      <h1>Loading GOG data</h1>
      <p>Reading the product index.</p>
    </main>
  )
}

function ErrorState({ message }: { message: string }) {
  return (
    <main className="page-shell state-shell">
      <h1>Dataset not available</h1>
      <p>{message}</p>
      <p>Run the snapshot build and site export before starting the local dev server.</p>
    </main>
  )
}

function themeIcon(preference: ThemePreference) {
  if (preference === 'light') return <Sun size={19} />
  if (preference === 'dark') return <Moon size={19} />
  return <Monitor size={19} />
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [snapshotDate, setSnapshotDate] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState(() => paramValue('q', ''))
  const [typeFilter, setTypeFilter] = useState(() => paramValue('type', 'all'))
  const [genreFilter, setGenreFilter] = useState(() => paramValue('genre', 'all'))
  const [osFilter, setOsFilter] = useState(() => paramValue('os', 'any'))
  const [availability, setAvailability] = useState<Availability>(() => paramValue('availability', 'all') as Availability)
  const [sortMode, setSortMode] = useState<SortMode>(() => paramValue('sort', 'relevance') as SortMode)
  const [viewMode, setViewMode] = useState<ViewMode>(() => paramValue('view', 'grid') as ViewMode)
  const [themePreference, setThemePreference] = useState<ThemePreference>(storedTheme)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [path, setPath] = useState(currentPath)
  const inputRef = useRef<HTMLInputElement | null>(null)


  const navigate = (next: string) => {
    window.history.pushState(null, '', `${import.meta.env.BASE_URL.replace(/\/$/, '')}${next}`)
    setPath(next)
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    let cancelled = false
    loadProducts()
      .then((payload) => {
        if (cancelled) return
        setProducts(payload.products)
        setStats(payload.stats)
        setSnapshotDate(payload.snapshotDate || '')
        setLoading(false)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setError(err.message)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolved = themePreference === 'auto' ? (media.matches ? 'dark' : 'light') : themePreference
      document.documentElement.dataset.theme = resolved
      document.documentElement.style.colorScheme = resolved
    }
    applyTheme()
    if (themePreference !== 'auto') return undefined
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [themePreference])

  useEffect(() => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (typeFilter !== 'all') params.set('type', typeFilter)
    if (genreFilter !== 'all') params.set('genre', genreFilter)
    if (osFilter !== 'any') params.set('os', osFilter)
    if (availability !== 'all') params.set('availability', availability)
    if (sortMode !== 'relevance') params.set('sort', sortMode)
    if (viewMode !== 'grid') params.set('view', viewMode)
    const suffix = params.size ? `?${params}` : window.location.pathname
    window.history.replaceState(null, '', suffix)
  }, [query, typeFilter, genreFilter, osFilter, availability, sortMode, viewMode])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      if (event.key === '/' && !typing) {
        event.preventDefault()
        inputRef.current?.focus()
      }
      if (event.key === 'Escape' && path.startsWith('/product/')) navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [path])

  useEffect(() => {
    const onPop = () => setPath(currentPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [query, typeFilter, genreFilter, osFilter, availability, sortMode, viewMode])

  const genreOptions = useMemo(() => countGenres(products), [products])

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const rows = products.filter((product) => {
      if (typeFilter !== 'all' && product.type !== typeFilter) return false
      if (genreFilter !== 'all' && !product.genres.includes(genreFilter)) return false
      if (osFilter === 'windows' && !product.windows) return false
      if (osFilter === 'macos' && !product.macos) return false
      if (osFilter === 'linux' && !product.linux) return false
      if (availability === 'deals' && !(product.discount && product.discount > 0)) return false
      if (availability === 'free' && product.price !== 0) return false
      if (availability === 'paid' && !(product.price !== null && product.price > 0)) return false
      if (availability === 'coming' && product.state !== 'coming-soon') return false
      if (tokens.length && !tokens.every((token) => product.searchText.includes(token))) return false
      return true
    })

    const scored = rows.map((product) => ({ product, score: queryScore(product, tokens) }))
    scored.sort((a, b) => {
      if (sortMode === 'relevance' && tokens.length && a.score !== b.score) return b.score - a.score
      if (sortMode === 'title') return a.product.title.localeCompare(b.product.title)
      if (sortMode === 'newest') return (b.product.releaseDate ? Date.parse(b.product.releaseDate) : 0) - (a.product.releaseDate ? Date.parse(a.product.releaseDate) : 0)
      if (sortMode === 'price-low') return nullableLast(a.product.price, Number.MAX_SAFE_INTEGER) - nullableLast(b.product.price, Number.MAX_SAFE_INTEGER)
      if (sortMode === 'price-high') return nullableLast(b.product.price, -1) - nullableLast(a.product.price, -1)
      if (sortMode === 'rating') return nullableLast(b.product.rating, -1) - nullableLast(a.product.rating, -1) || b.product.reviews - a.product.reviews
      if (sortMode === 'discount') return nullableLast(b.product.discount, -1) - nullableLast(a.product.discount, -1)
      return b.product.reviews - a.product.reviews || nullableLast(b.product.rating, -1) - nullableLast(a.product.rating, -1)
    })
    return scored.map((entry) => entry.product)
  }, [products, query, typeFilter, genreFilter, osFilter, availability, sortMode])

  const scatterData = useMemo(() => products
    .filter((product) => product.price !== null && product.price > 0 && product.rating !== null)
    .filter((_, index) => index % 8 === 0)
    .map((product) => ({ price: product.price || 0, rating: product.rating || 0, reviews: product.reviews, title: product.title })), [products])

  const productMatch = path.match(/^\/product\/(\d+)/)
  const routeProduct = productMatch ? products.find((product) => product.id === Number(productMatch[1])) || null : null

  if (loading) return <LoadingState />
  if (error || !stats) return <ErrorState message={error || 'The data file could not be read.'} />

  const visible = filtered.slice(0, visibleCount)
  const hasMore = visibleCount < filtered.length
  const averagePrice = stats.price.average === null ? 'Unknown' : money(stats.price.average)
  const nextTheme = themePreference === 'auto' ? 'light' : themePreference === 'light' ? 'dark' : 'auto'

  const changeTheme = () => {
    if (nextTheme === 'auto') window.localStorage.removeItem(THEME_KEY)
    else window.localStorage.setItem(THEME_KEY, nextTheme)
    setThemePreference(nextTheme)
  }

  return (
    <main className="page-shell">
      <header className="hero">
        <nav className="top-nav" aria-label="Project links">
          <span className="brand-mark"><SiGogdotcom size={18} /> GOG Data</span>
          <div className="nav-actions">
            <a className="icon-button" href="https://github.com/Sudo-Ivan/GOG-Data" target="_blank" rel="noreferrer" title="GitHub repository" aria-label="GitHub repository">
              <SiGithub size={19} />
            </a>
            <a className="icon-button" href="https://github.com/Sudo-Ivan/GOG-Data/releases/latest" target="_blank" rel="noreferrer" title="Download dataset" aria-label="Download dataset">
              <Download size={19} />
            </a>
            <button className={`icon-button ${viewMode === 'insights' ? 'active' : ''}`} type="button" onClick={() => { setViewMode('insights'); navigate('/') }} title="Open charts" aria-label="Open charts">
              <ChartColumn size={19} />
            </button>
            <button className="icon-button" type="button" onClick={() => navigate('/advanced')} title="Advanced search" aria-label="Advanced search">
              <SlidersHorizontal size={19} />
            </button>
            <button className="icon-button" type="button" onClick={changeTheme} title={`Theme: ${themePreference}. Switch to ${nextTheme}.`} aria-label={`Theme: ${themePreference}. Switch to ${nextTheme}.`}>
              {themeIcon(themePreference)}
            </button>
          </div>
        </nav>
        <div className="hero-copy">
          <span className="eyebrow">Snapshot {snapshotDate || 'pending'}</span>
          <h1>Search the GOG catalog.</h1>
          <p>
            A static index of GOG store metadata for launchers, self-hosted services, websites, and research. It covers games, packs, DLC, prices, platforms, genres, ratings, languages, system requirements, and release dates.
          </p>
        </div>
        <div className="stats-grid" aria-label="Dataset summary">
          <StatCard label="Products" value={integer(stats.productCount)} detail={`${integer(stats.gamePackCount)} games and packs`} />
          <StatCard label="For sale" value={integer(stats.forSaleCount)} detail={`${integer(stats.onSaleCount)} discounted`} />
          <StatCard label="Linux support" value={integer(stats.osCounts[2]?.count ?? 0)} detail={`${integer(stats.dosboxCount)} use DOSBox`} />
          <StatCard label="Average price" value={averagePrice} detail={`Average rating ${stats.rating.average ?? 'unknown'}`} />
        </div>
      </header>

      {routeProduct ? (
        <ProductDetail product={routeProduct} onClose={() => navigate('/')} />
      ) : path === '/advanced' ? (
        <AdvancedSearch products={products} onSelect={(product) => navigate(`/product/${product.id}`)} />
      ) : (
        <>
      <div className="view-switch" aria-label="Views">
        <button className={viewMode === 'grid' ? 'active' : ''} type="button" onClick={() => setViewMode('grid')} title="Grid view" aria-label="Grid view">
          <LayoutGrid size={18} />
          <span>Grid</span>
        </button>
        <button className={viewMode === 'table' ? 'active' : ''} type="button" onClick={() => setViewMode('table')} title="Table view" aria-label="Table view">
          <Table2 size={18} />
          <span>Table</span>
        </button>
        <button className={viewMode === 'insights' ? 'active' : ''} type="button" onClick={() => setViewMode('insights')} title="Insights view" aria-label="Insights view">
          <ChartColumn size={18} />
          <span>Insights</span>
        </button>
      </div>

      {viewMode !== 'insights' ? (
        <>
          <section className="search-panel" aria-label="Search filters">
            <div className="search-input-wrap">
              <label htmlFor="search">Search</label>
              <Search className="search-icon" size={16} />
              <input
                id="search"
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Title, developer, publisher, genre, or tag"
                type="search"
              />
              <span className="key-hint">/</span>
            </div>
            <label>
              Type
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                <option value="all">All products</option>
                <option value="game">Games</option>
                <option value="pack">Packs</option>
                <option value="dlc">DLC</option>
                <option value="extras">Extras</option>
              </select>
            </label>
            <label>
              Genre
              <select value={genreFilter} onChange={(event) => setGenreFilter(event.target.value)}>
                <option value="all">All genres</option>
                {genreOptions.map((genre) => <option key={genre.name} value={genre.name}>{genre.name}</option>)}
              </select>
            </label>
            <label>
              Platform
              <select value={osFilter} onChange={(event) => setOsFilter(event.target.value)}>
                <option value="any">Any platform</option>
                <option value="windows">Windows</option>
                <option value="macos">macOS</option>
                <option value="linux">Linux</option>
              </select>
            </label>
            <label>
              Price
              <select value={availability} onChange={(event) => setAvailability(event.target.value as Availability)}>
                <option value="all">Any price</option>
                <option value="deals">Discounted</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
                <option value="coming">Coming soon</option>
              </select>
            </label>
            <label>
              Sort
              <select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)}>
                <option value="relevance">Relevance</option>
                <option value="popular">Most reviewed</option>
                <option value="newest">Newest release</option>
                <option value="price-low">Price low to high</option>
                <option value="price-high">Price high to low</option>
                <option value="rating">Highest rated</option>
                <option value="discount">Largest discount</option>
                <option value="title">Title</option>
              </select>
            </label>
          </section>

          <section className="results-heading">
            <div>
              <span className="eyebrow">Catalog</span>
              <h2>{integer(filtered.length)} matching products</h2>
            </div>
            <p>{compact(products.length)} total records</p>
          </section>

          {viewMode === 'grid' ? (
            <section className="product-grid" aria-label="Products">
              {visible.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={(product) => navigate(`/product/${product.id}`)} />
              ))}
            </section>
          ) : (
            <ProductTable products={visible} onSelect={(product) => navigate(`/product/${product.id}`)} sortMode={sortMode} onSort={(mode) => setSortMode(mode as SortMode)} />
          )}

          {hasMore ? (
            <div className="load-more-wrap">
              <button className="load-more" type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                Show more products
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <section className="insights-header">
            <span className="eyebrow">Insights</span>
            <h2>Catalog shape</h2>
            <p>Counts are calculated from the same snapshot used by the search index.</p>
          </section>

          <div className="stats-grid insight-stats" aria-label="Catalog insights">
            <StatCard label="Free products" value={integer(stats.freeCount)} detail={`${integer(stats.onSaleCount)} currently discounted`} />
            <StatCard label="Coming soon" value={integer(stats.upcomingReleaseCount)} detail={`${integer(stats.inDevelopmentCount)} in development`} />
            <StatCard label="Series" value={integer(stats.seriesCount)} detail={`${integer(stats.requirementCount)} products have system requirements`} />
            <StatCard label="Price history" value={integer(stats.priceHistory.productCount)} detail={stats.priceHistory.firstDate ? `${stats.priceHistory.firstDate} to ${stats.priceHistory.lastDate}` : 'No snapshots yet'} />
          </div>

          <section className="overview-grid" aria-label="Catalog overview">
            <ReleaseChart data={stats.releaseYears} />
            <BarChart title="Product types" data={stats.typeCounts} accent="mint" />
            <BarChart title="Operating systems" data={stats.osCounts} accent="blue" />
            <PlatformDonut data={stats.osCounts} />
            <BarChart title="Price distribution" data={stats.priceBuckets} />
          </section>

          <section className="charts-grid">
            <PriceRatingScatter data={scatterData} />
            <BarChart title="Discount depth" data={stats.discountBuckets} accent="orange" />
            <BarChart title="Rating distribution" data={stats.ratingBuckets} accent="mint" />
            <BarChart title="Top genres" data={stats.topGenres} accent="blue" />
            <BarChart title="Top tags" data={stats.topTags} accent="orange" />
            <BarChart title="Top developers" data={stats.topDevelopers} />
            <BarChart title="Top publishers" data={stats.topPublishers} accent="mint" />
            <BarChart title="Top series" data={stats.topSeries} accent="blue" />
            <BarChart title="Top features" data={stats.topFeatures} accent="orange" />
            <BarChart title="Technologies" data={stats.technologies} accent="mint" />
            <BarChart title="Age rating systems" data={stats.ageRatings} accent="blue" />
            <BarChart title="Most common languages" data={stats.languages} accent="orange" />
          </section>
        </>
      )}

        </>
      )}

      <footer className="footer">
        <p>
          Independent dataset project. Not affiliated with or endorsed by GOG, CD PROJEKT,
          or any game publisher. Store content and trademarks belong to their owners.
        </p>
        <p>Long descriptions, review text, changelogs, and downloaded media are not redistributed.</p>
      </footer>
    </main>
  )
}
