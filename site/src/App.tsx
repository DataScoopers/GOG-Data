import { useEffect, useMemo, useRef, useState } from 'react'
import { loadProducts, compact, integer, money, type Product, type Stats, type CountEntry } from './data'
import { BarChart, ReleaseChart, StatCard } from './components/charts'
import { ProductCard } from './components/ProductCard'
import { ProductDetail } from './components/ProductDetail'

type Availability = 'all' | 'deals' | 'free' | 'paid' | 'coming'
type SortMode = 'relevance' | 'popular' | 'newest' | 'price-low' | 'price-high' | 'rating' | 'discount' | 'title'

const PAGE_SIZE = 20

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

function LoadingState() {
  return (
    <main className="page-shell state-shell">
      <div className="loader" />
      <h1>Loading GOG data</h1>
      <p>Reading the compressed product index.</p>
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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [selected, setSelected] = useState<Product | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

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
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (typeFilter !== 'all') params.set('type', typeFilter)
    if (genreFilter !== 'all') params.set('genre', genreFilter)
    if (osFilter !== 'any') params.set('os', osFilter)
    if (availability !== 'all') params.set('availability', availability)
    if (sortMode !== 'relevance') params.set('sort', sortMode)
    const suffix = params.size ? `?${params}` : window.location.pathname
    window.history.replaceState(null, '', suffix)
  }, [query, typeFilter, genreFilter, osFilter, availability, sortMode])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      if (event.key === '/' && !typing) {
        event.preventDefault()
        inputRef.current?.focus()
      }
      if (event.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [query, typeFilter, genreFilter, osFilter, availability, sortMode])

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

  if (loading) return <LoadingState />
  if (error || !stats) return <ErrorState message={error || 'The data file could not be read.'} />

  const visible = filtered.slice(0, visibleCount)
  const hasMore = visibleCount < filtered.length
  const averagePrice = stats.price.average === null ? 'Unknown' : money(stats.price.average)

  return (
    <main className="page-shell">
      <header className="hero">
        <nav className="top-nav" aria-label="Project links">
          <span className="brand-mark">GOG Data</span>
          <div>
            <a href="https://github.com/Sudo-Ivan/GOG-Data">Repository</a>
            <a href="https://github.com/Sudo-Ivan/GOG-Data/releases">Downloads</a>
            <a href="#charts">Charts</a>
          </div>
        </nav>
        <div className="hero-copy">
          <span className="eyebrow">Snapshot {snapshotDate || 'pending'}</span>
          <h1>Search the GOG catalog.</h1>
          <p>
            A static search index and chart view of the public GOG store catalog. The data covers games, packs, DLC, and extras, with prices, platforms, genres, ratings, languages, developers, publishers, and release dates.
          </p>
        </div>
        <div className="stats-grid" aria-label="Dataset summary">
          <StatCard label="Products" value={integer(stats.productCount)} detail={`${integer(stats.gamePackCount)} games and packs`} />
          <StatCard label="For sale" value={integer(stats.forSaleCount)} detail={`${integer(stats.onSaleCount)} discounted`} />
          <StatCard label="Free" value={integer(stats.freeCount)} detail="Current catalog price" />
          <StatCard label="Average price" value={averagePrice} detail={`Average rating ${stats.rating.average ?? 'unknown'}`} />
        </div>
      </header>

      <section className="search-panel" aria-label="Search filters">
        <div className="search-input-wrap">
          <label htmlFor="search">Search</label>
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

      <section className="overview-grid" id="charts" aria-label="Catalog overview">
        <ReleaseChart data={stats.releaseYears} />
        <BarChart title="Product types" data={stats.typeCounts} accent="mint" />
        <BarChart title="Operating systems" data={stats.osCounts} accent="blue" />
        <BarChart title="Price distribution" data={stats.priceBuckets} />
      </section>

      <section className="results-heading">
        <div>
          <span className="eyebrow">Catalog</span>
          <h2>{integer(filtered.length)} matching products</h2>
        </div>
        <p>{compact(products.length)} total records</p>
      </section>

      <section className="product-grid" aria-label="Products">
        {visible.map((product) => (
          <ProductCard key={product.id} product={product} onSelect={setSelected} />
        ))}
      </section>

      {hasMore ? (
        <div className="load-more-wrap">
          <button className="load-more" type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
            Show more products
          </button>
        </div>
      ) : null}

      <section className="insights-header">
        <span className="eyebrow">Visualizations</span>
        <h2>Catalog shape</h2>
        <p>Counts are calculated from the same snapshot used by the search index.</p>
      </section>

      <section className="charts-grid">
        <BarChart title="Discount depth" data={stats.discountBuckets} accent="orange" />
        <BarChart title="Rating distribution" data={stats.ratingBuckets} accent="mint" />
        <BarChart title="Top genres" data={stats.topGenres} accent="blue" />
        <BarChart title="Top tags" data={stats.topTags} accent="orange" />
        <BarChart title="Top developers" data={stats.topDevelopers} />
        <BarChart title="Top publishers" data={stats.topPublishers} accent="mint" />
        <BarChart title="Age rating systems" data={stats.ageRatings} accent="blue" />
        <BarChart title="Most common languages" data={stats.languages} accent="orange" />
      </section>

      <footer className="footer">
        <p>
          Independent dataset project. Not affiliated with or endorsed by GOG, CD PROJEKT,
          or any game publisher. Store content and trademarks belong to their owners.
        </p>
        <p>Long descriptions, review text, changelogs, and downloaded media are not redistributed.</p>
      </footer>

      {selected ? <ProductDetail product={selected} onClose={() => setSelected(null)} /> : null}
    </main>
  )
}
