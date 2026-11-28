import type { Product } from './data'

export interface Filters {
  q: string
  type: string
  genre: string
  os: string[]
  price: string
  from: string
  to: string
  minPrice: string
  maxPrice: string
  minRating: string
  minReviews: string
  minDiscount: string
  lang: string
  dev: string
  pub: string
  tag: string
  series: string
  feature: string
  tech: string
  age: string
  sort: string
  dir: string
}

export const EMPTY_FILTERS: Filters = {
  q: '', type: '', genre: '', os: [], price: '', from: '', to: '',
  minPrice: '', maxPrice: '', minRating: '', minReviews: '', minDiscount: '',
  lang: '', dev: '', pub: '', tag: '', series: '', feature: '', tech: '', age: '',
  sort: '', dir: '',
}

export type SortKey = 'relevance' | 'reviews' | 'title' | 'release' | 'price' | 'rating' | 'discount'

export interface SortDef {
  key: SortKey
  label: string
  defaultDir: 'asc' | 'desc'
  needsQuery?: boolean
}

export const SORTS: SortDef[] = [
  { key: 'relevance', label: 'Relevance', defaultDir: 'desc', needsQuery: true },
  { key: 'reviews', label: 'Most reviewed', defaultDir: 'desc' },
  { key: 'title', label: 'Title', defaultDir: 'asc' },
  { key: 'release', label: 'Release date', defaultDir: 'desc' },
  { key: 'price', label: 'Price', defaultDir: 'asc' },
  { key: 'rating', label: 'Rating', defaultDir: 'desc' },
  { key: 'discount', label: 'Discount', defaultDir: 'desc' },
]

export function sortDef(key: string): SortDef {
  return SORTS.find((entry) => entry.key === key) || SORTS[1]
}

export function resolveSort(filters: Pick<Filters, 'q' | 'sort' | 'dir'>): { key: SortKey; dir: 'asc' | 'desc' } {
  let key = filters.sort as SortKey
  const def = SORTS.find((entry) => entry.key === key)
  if (!def || (def.needsQuery && !filters.q.trim())) {
    key = filters.q.trim() ? 'relevance' : 'reviews'
  }
  const finalDef = sortDef(key)
  const dir = filters.dir === 'asc' || filters.dir === 'desc' ? filters.dir : finalDef.defaultDir
  return { key, dir }
}

export function filtersFromParams(params: URLSearchParams): Filters {
  return {
    q: params.get('q') || '',
    type: params.get('type') || '',
    genre: params.get('genre') || '',
    os: (params.get('os') || '').split(',').filter(Boolean),
    price: params.get('price') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
    minRating: params.get('minRating') || '',
    minReviews: params.get('minReviews') || '',
    minDiscount: params.get('minDiscount') || '',
    lang: params.get('lang') || '',
    dev: params.get('dev') || '',
    pub: params.get('pub') || '',
    tag: params.get('tag') || '',
    series: params.get('series') || '',
    feature: params.get('feature') || '',
    tech: params.get('tech') || '',
    age: params.get('age') || '',
    sort: params.get('sort') || '',
    dir: params.get('dir') || '',
  }
}

export function queryScore(product: Product, tokens: string[]): number {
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

const lower = (value: string) => value.toLowerCase()

export interface KnownValues {
  genre: Set<string>
  tag: Set<string>
  feature: Set<string>
  tech: Set<string>
  dev: Set<string>
  pub: Set<string>
  series: Set<string>
  lang: Set<string>
  age: Set<string>
}

const knownCache = new WeakMap<Product[], KnownValues>()

export function knownValues(products: Product[]): KnownValues {
  const cached = knownCache.get(products)
  if (cached) return cached
  const build: KnownValues = {
    genre: new Set(), tag: new Set(), feature: new Set(), tech: new Set(),
    dev: new Set(), pub: new Set(), series: new Set(), lang: new Set(), age: new Set(),
  }
  for (const product of products) {
    for (const v of product.genres) build.genre.add(lower(v))
    for (const v of product.tags) build.tag.add(lower(v))
    for (const v of product.features) build.feature.add(lower(v))
    for (const v of product.technologies) build.tech.add(lower(v))
    for (const v of product.developers) build.dev.add(lower(v))
    for (const v of product.publishers) build.pub.add(lower(v))
    if (product.seriesName) build.series.add(lower(product.seriesName))
    for (const v of product.languages) build.lang.add(lower(v))
    for (const v of product.ageRatings) build.age.add(lower(v))
  }
  knownCache.set(products, build)
  return build
}

function matchField(known: Set<string>, values: string[], query: string): boolean {
  if (!query) return true
  if (known.has(query)) return values.some((entry) => lower(entry) === query)
  return values.some((entry) => lower(entry).includes(query))
}

export function filterProducts(products: Product[], filters: Filters): Product[] {
  const tokens = lower(filters.q).split(/\s+/).filter(Boolean)
  const minPriceCents = filters.minPrice !== '' && !Number.isNaN(Number(filters.minPrice)) ? Math.round(Number(filters.minPrice) * 100) : null
  const maxPriceCents = filters.maxPrice !== '' && !Number.isNaN(Number(filters.maxPrice)) ? Math.round(Number(filters.maxPrice) * 100) : null
  const minRating = filters.minRating ? Number(filters.minRating) : null
  const minReviews = filters.minReviews ? Number(filters.minReviews) : null
  const minDiscount = filters.minDiscount ? Number(filters.minDiscount) : null
  const hasDateBound = Boolean(filters.from || filters.to)
  const known = knownValues(products)
  const lang = lower(filters.lang)
  const dev = lower(filters.dev)
  const pub = lower(filters.pub)
  const tag = lower(filters.tag)
  const series = lower(filters.series)
  const feature = lower(filters.feature)
  const tech = lower(filters.tech)
  const age = lower(filters.age)

  return products.filter((product) => {
    if (filters.type && product.type !== filters.type) return false
    if (filters.genre && !matchField(known.genre, product.genres, lower(filters.genre))) return false
    for (const os of filters.os) {
      if (os === 'windows' && !product.windows) return false
      if (os === 'macos' && !product.macos) return false
      if (os === 'linux' && !product.linux) return false
    }
    if (filters.price === 'deals' && !product.discount) return false
    if (filters.price === 'free' && product.price !== 0) return false
    if (filters.price === 'paid' && (product.price === null || product.price <= 0)) return false
    if (filters.price === 'coming' && product.releaseStatus !== 'coming-soon') return false
    if (hasDateBound) {
      if (!product.releaseDate) return false
      const date = product.releaseDate.slice(0, 10)
      if (filters.from && date < filters.from) return false
      if (filters.to && date > filters.to) return false
    }
    if (minPriceCents !== null && (product.price === null || product.price < minPriceCents)) return false
    if (maxPriceCents !== null && (product.price === null || product.price > maxPriceCents)) return false
    if (minRating !== null && (product.rating === null || product.rating < minRating)) return false
    if (minReviews !== null && product.reviews < minReviews) return false
    if (minDiscount !== null && (product.discount === null || product.discount < minDiscount)) return false
    if (lang && !matchField(known.lang, product.languages, lang)) return false
    if (dev && !matchField(known.dev, product.developers, dev)) return false
    if (pub && !matchField(known.pub, product.publishers, pub)) return false
    if (tag && !matchField(known.tag, product.tags, tag)) return false
    if (series) {
      if (known.series.has(series) ? lower(product.seriesName || '') !== series : !lower(product.seriesName || '').includes(series)) return false
    }
    if (feature && !matchField(known.feature, product.features, feature)) return false
    if (tech && !matchField(known.tech, product.technologies, tech)) return false
    if (age && !matchField(known.age, product.ageRatings, age)) return false
    if (tokens.length && !tokens.every((token) => product.searchText.includes(token))) return false
    return true
  })
}

function compareNullable(a: number | null, b: number | null, dir: 1 | -1): number {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  return (a - b) * dir
}

function compareNullableText(a: string | null, b: string | null, dir: 1 | -1): number {
  const emptyA = !a
  const emptyB = !b
  if (emptyA && emptyB) return 0
  if (emptyA) return 1
  if (emptyB) return -1
  return (a as string).localeCompare(b as string) * dir
}

export function sortProducts(rows: Product[], key: SortKey, dir: 'asc' | 'desc', tokens: string[]): Product[] {
  const sign: 1 | -1 = dir === 'asc' ? 1 : -1
  const sorted = [...rows]
  sorted.sort((a, b) => {
    let result = 0
    switch (key) {
      case 'relevance':
        result = (queryScore(a, tokens) - queryScore(b, tokens)) * sign
        break
      case 'reviews':
        result = (a.reviews - b.reviews) * sign
        break
      case 'title':
        result = a.title.localeCompare(b.title) * sign
        break
      case 'release':
        result = compareNullableText(a.releaseDate, b.releaseDate, sign)
        break
      case 'price':
        result = compareNullable(a.price, b.price, sign)
        break
      case 'rating':
        result = compareNullable(a.rating, b.rating, sign)
        break
      case 'discount':
        result = compareNullable(a.discount, b.discount, sign)
        break
    }
    return result || a.title.localeCompare(b.title)
  })
  return sorted
}

export function applyFilters(products: Product[], filters: Filters): Product[] {
  const rows = filterProducts(products, filters)
  const { key, dir } = resolveSort(filters)
  const tokens = lower(filters.q).split(/\s+/).filter(Boolean)
  return sortProducts(rows, key, dir, tokens)
}
