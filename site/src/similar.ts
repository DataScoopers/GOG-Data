import type { Product } from './data'

interface Indexed {
  genres: Set<string>
  tags: Set<string>
}

const indexCache = new WeakMap<Product, Indexed>()

function indexOf(product: Product): Indexed {
  const cached = indexCache.get(product)
  if (cached) return cached
  const indexed: Indexed = {
    genres: new Set(product.genres.map((entry) => entry.toLowerCase())),
    tags: new Set(product.tags.map((entry) => entry.toLowerCase())),
  }
  indexCache.set(product, indexed)
  return indexed
}

export function similarGames(product: Product, products: Product[], limit = 12): Product[] {
  const base = indexOf(product)
  const year = product.releaseDate ? Number(product.releaseDate.slice(0, 4)) : null
  const scored: Array<{ item: Product; score: number }> = []
  for (const other of products) {
    if (other.id === product.id) continue
    if (other.type !== 'game' && other.type !== 'pack') continue
    const index = indexOf(other)
    let score = 0
    for (const genre of base.genres) if (index.genres.has(genre)) score += 3
    for (const tag of base.tags) if (index.tags.has(tag)) score += 1
    if (product.developers.length && other.developers.includes(product.developers[0])) score += 4
    if (product.seriesName && other.seriesName === product.seriesName) score += 6
    if (year !== null && other.releaseDate) {
      const otherYear = Number(other.releaseDate.slice(0, 4))
      if (Math.abs(otherYear - year) <= 3) score += 1
    }
    if (score >= 6) scored.push({ item: other, score })
  }
  scored.sort((a, b) => b.score - a.score || b.item.reviews - a.item.reviews)
  return scored.slice(0, limit).map((entry) => entry.item)
}
