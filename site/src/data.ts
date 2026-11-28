export interface CountEntry {
  name: string
  count: number
}

export interface YearEntry {
  year: number
  count: number
}

export interface Stats {
  productCount: number
  gamePackCount: number
  forSaleCount: number
  freeCount: number
  onSaleCount: number
  typeCounts: CountEntry[]
  stateCounts: CountEntry[]
  osCounts: CountEntry[]
  releaseYears: YearEntry[]
  priceBuckets: CountEntry[]
  discountBuckets: CountEntry[]
  ratingBuckets: CountEntry[]
  topGenres: CountEntry[]
  topTags: CountEntry[]
  topDevelopers: CountEntry[]
  topPublishers: CountEntry[]
  ageRatings: CountEntry[]
  languages: CountEntry[]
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
  searchText: string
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
    const product: Omit<Product, 'searchText'> = {
      id: numberValue(at(row, 'id')),
      slug: text(at(row, 'slug')),
      title: text(at(row, 'title')),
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
      developers: list(at(row, 'developers')),
      publishers: list(at(row, 'publishers')),
      genres: list(at(row, 'genres')),
      tags: list(at(row, 'tags')),
      languages: list(at(row, 'languages')),
    }
    return {
      ...product,
      searchText: [
        product.title,
        product.slug,
        product.type,
        ...product.developers,
        ...product.publishers,
        ...product.genres,
        ...product.tags,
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
