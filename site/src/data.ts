export interface CountEntry {
  name: string
  count: number
}

export interface YearEntry {
  year: number
  count: number
}

export interface PriceHistorySummary {
  productCount: number
  firstDate: string | null
  lastDate: string | null
}

export interface Stats {
  productCount: number
  gamePackCount: number
  forSaleCount: number
  freeCount: number
  onSaleCount: number
  inDevelopmentCount: number
  dosboxCount: number
  seriesCount: number
  requirementCount: number
  typeCounts: CountEntry[]
  stateCounts: CountEntry[]
  osCounts: CountEntry[]
  releaseYears: YearEntry[]
  upcomingReleaseCount: number
  priceBuckets: CountEntry[]
  discountBuckets: CountEntry[]
  ratingBuckets: CountEntry[]
  topGenres: CountEntry[]
  topTags: CountEntry[]
  topDevelopers: CountEntry[]
  topPublishers: CountEntry[]
  topSeries: CountEntry[]
  topFeatures: CountEntry[]
  technologies: CountEntry[]
  ageRatings: CountEntry[]
  languages: CountEntry[]
  priceHistory: PriceHistorySummary
  price: {
    min: number | null
    max: number | null
    average: number | null
  }
  rating: {
    average: number | null
  }
  sizeMb: {
    max: number | null
    average: number | null
  }
}

export interface Payload {
  fields: string[]
  products: unknown[][]
  stats: Stats
  snapshotDate?: string
}

export interface Requirement {
  os: string
  type: string
  text: string
}

export interface Product {
  id: number
  slug: string
  title: string
  type: string
  state: string
  releaseDate: string | null
  storeReleaseDate: string | null
  basePrice: number | null
  price: number | null
  discount: number | null
  rating: number | null
  reviews: number
  windows: boolean
  macos: boolean
  linux: boolean
  sizeMb: number | null
  url: string
  cover: string | null
  developers: string[]
  publishers: string[]
  genres: string[]
  tags: string[]
  languages: string[]
  releaseStatus: string | null
  inDevelopment: boolean
  usesDosbox: boolean
  seriesName: string | null
  supportUrl: string | null
  forumUrl: string | null
  ageRatings: string[]
  features: string[]
  technologies: string[]
  pcGamingWikiUrl: string | null
  protonDbUrl: string | null
  searchText: string
  rawTitle: string
}

export interface PricePoint {
  date: string
  price: number | null
  discount: number
}

interface PriceHistoryPayload {
  history: Record<string, [string, number | null, number][]>
}

export function clean(value: string): string {
  return value.replace(/\s[\u2014\u2013]\s/g, ' - ').replace(/[\u2014\u2013]/g, '-')
}

const text = (value: unknown): string => String(value ?? '')
const numberValue = (value: unknown): number => typeof value === 'number' ? value : 0
const nullableNumber = (value: unknown): number | null => typeof value === 'number' ? value : null
const nullableText = (value: unknown): string | null => typeof value === 'string' && value ? value : null
const list = (value: unknown): string[] => Array.isArray(value) ? value.map(String) : []

export function decodeProducts(payload: Payload): Product[] {
  const positions = new Map(payload.fields.map((field, index) => [field, index]))
  const at = (row: unknown[], field: string) => row[positions.get(field) ?? -1]

  return payload.products.map((row) => {
    const rawTitle = text(at(row, 'title')).toLowerCase()
    const product: Omit<Product, 'searchText' | 'pcGamingWikiUrl' | 'protonDbUrl' | 'rawTitle'> & { rawTitle?: string } = {
      id: numberValue(at(row, 'id')),
      slug: text(at(row, 'slug')),
      title: clean(text(at(row, 'title'))),
      type: text(at(row, 'type')),
      state: text(at(row, 'state')),
      releaseDate: nullableText(at(row, 'releaseDate')),
      storeReleaseDate: nullableText(at(row, 'storeReleaseDate')),
      basePrice: nullableNumber(at(row, 'basePrice')),
      price: nullableNumber(at(row, 'price')),
      discount: nullableNumber(at(row, 'discount')),
      rating: nullableNumber(at(row, 'rating')),
      reviews: numberValue(at(row, 'reviews')),
      windows: at(row, 'windows') === 1,
      macos: at(row, 'macos') === 1,
      linux: at(row, 'linux') === 1,
      sizeMb: nullableNumber(at(row, 'sizeMb')),
      url: text(at(row, 'url')),
      cover: nullableText(at(row, 'cover')),
      developers: list(at(row, 'developers')).map(clean),
      publishers: list(at(row, 'publishers')).map(clean),
      genres: list(at(row, 'genres')),
      tags: list(at(row, 'tags')),
      languages: list(at(row, 'languages')),
      releaseStatus: nullableText(at(row, 'releaseStatus')),
      inDevelopment: at(row, 'inDevelopment') === 1,
      usesDosbox: at(row, 'usesDosbox') === 1,
      seriesName: nullableText(at(row, 'seriesName')) ? clean(nullableText(at(row, 'seriesName')) as string) : null,
      supportUrl: nullableText(at(row, 'supportUrl')),
      forumUrl: nullableText(at(row, 'forumUrl')),
      ageRatings: list(at(row, 'ageRatings')),
      features: list(at(row, 'features')),
      technologies: list(at(row, 'technologies')),
    }
    const gameLike = product.type === 'game' || product.type === 'pack'
    const pcGamingWikiUrl = gameLike
      ? `https://www.pcgamingwiki.com/api/gog.php?page=${product.id}`
      : null
    const protonDbUrl = gameLike && product.windows
      ? `https://www.protondb.com/search?q=${encodeURIComponent(product.title)}`
      : null
    return {
      ...product,
      pcGamingWikiUrl,
      protonDbUrl,
      rawTitle,
      searchText: [
        product.title,
        product.slug,
        product.type,
        product.seriesName || '',
        ...product.developers,
        ...product.publishers,
        ...product.genres,
        ...product.tags,
        ...product.features,
        rawTitle,
      ].join(' ').toLowerCase(),
    }
  })
}

export async function loadProducts(): Promise<{ products: Product[]; stats: Stats; snapshotDate?: string }> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/products.json`)
  if (!response.ok) {
    throw new Error(`data request failed with status ${response.status}`)
  }
  const payload = await response.json() as Payload
  return { products: decodeProducts(payload), stats: payload.stats, snapshotDate: payload.snapshotDate }
}

let priceHistoryPromise: Promise<Record<number, PricePoint[]>> | null = null

export function loadPriceHistory(): Promise<Record<number, PricePoint[]>> {
  if (!priceHistoryPromise) {
    priceHistoryPromise = fetch(`${import.meta.env.BASE_URL}data/price-history.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`price history request failed with status ${response.status}`)
        return response.json() as Promise<PriceHistoryPayload>
      })
      .then((payload) => Object.fromEntries(
        Object.entries(payload.history || {}).map(([id, rows]) => [
          Number(id),
          rows.map(([date, price, discount]) => ({ date, price, discount })),
        ]),
      ))
      .catch(() => ({}))
  }
  return priceHistoryPromise
}

export interface ProductDetails {
  requirements: Requirement[]
  additionalRequirements: string | null
}

let detailsPromise: Promise<Record<number, ProductDetails>> | null = null

export function loadDetails(): Promise<Record<number, ProductDetails>> {
  if (!detailsPromise) {
    detailsPromise = fetch(`${import.meta.env.BASE_URL}data/details.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`details request failed with status ${response.status}`)
        return response.json() as Promise<{ details: Record<string, { requirements?: Requirement[]; additionalRequirements?: string }> }>
      })
      .then((payload) => Object.fromEntries(
        Object.entries(payload.details || {}).map(([id, entry]) => [
          Number(id),
          {
            requirements: Array.isArray(entry.requirements) ? entry.requirements : [],
            additionalRequirements: entry.additionalRequirements || null,
          },
        ]),
      ))
      .catch(() => ({}))
  }
  return detailsPromise
}

export function money(cents: number | null): string {
  if (cents === null) return 'No price'
  if (cents === 0) return 'Free'
  return `$${(cents / 100).toFixed(2)}`
}

export function integer(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Unknown'
  return new Intl.NumberFormat('en-US').format(value)
}

export function compact(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Unknown'
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

export function dateText(value: string | null): string {
  return value || 'Unknown'
}

export function sizeText(value: number | null): string {
  if (value === null) return 'Unknown'
  if (value >= 1024) return `${(value / 1024).toFixed(1)} GB`
  return `${value} MB`
}

export function typeLabel(value: string): string {
  if (value === 'dlc') return 'DLC'
  return value.charAt(0).toUpperCase() + value.slice(1)
}
