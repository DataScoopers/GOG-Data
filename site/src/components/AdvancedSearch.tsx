import { useMemo, useState } from 'react'
import type { Product } from '../data'
import { integer } from '../data'
import { ProductCard } from './ProductCard'

export function AdvancedSearch({ products, onSelect }: { products: Product[]; onSelect: (product: Product) => void }) {
  const [releaseFrom, setReleaseFrom] = useState('')
  const [releaseTo, setReleaseTo] = useState('')
  const [minRating, setMinRating] = useState('')
  const [minReviews, setMinReviews] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [language, setLanguage] = useState('')
  const [series, setSeries] = useState('')
  const [linuxOnly, setLinuxOnly] = useState(false)
  const [inDevelopment, setInDevelopment] = useState(false)

  const filtered = useMemo(() => products.filter((product) => {
    const year = product.releaseDate ? Number(product.releaseDate.slice(0, 4)) : null
    if (releaseFrom && (year === null || year < Number(releaseFrom))) return false
    if (releaseTo && (year === null || year > Number(releaseTo))) return false
    if (minRating && (product.rating === null || product.rating < Number(minRating))) return false
    if (minReviews && product.reviews < Number(minReviews)) return false
    if (maxPrice && (product.price === null || product.price > Number(maxPrice) * 100)) return false
    if (language && !product.languages.includes(language.toLowerCase())) return false
    if (series && !(product.seriesName || '').toLowerCase().includes(series.toLowerCase())) return false
    if (linuxOnly && !product.linux) return false
    if (inDevelopment && !product.inDevelopment) return false
    return true
  }), [products, releaseFrom, releaseTo, minRating, minReviews, maxPrice, language, series, linuxOnly, inDevelopment])

  return (
    <section className="advanced-page">
      <span className="eyebrow">Advanced search</span>
      <h2>Filter by release, price, rating, language, and support.</h2>
      <div className="advanced-grid">
        <label>Release from<input value={releaseFrom} onChange={(e) => setReleaseFrom(e.target.value)} inputMode="numeric" placeholder="2000" /></label>
        <label>Release to<input value={releaseTo} onChange={(e) => setReleaseTo(e.target.value)} inputMode="numeric" placeholder="2026" /></label>
        <label>Minimum rating<input value={minRating} onChange={(e) => setMinRating(e.target.value)} inputMode="decimal" placeholder="4.5" /></label>
        <label>Minimum reviews<input value={minReviews} onChange={(e) => setMinReviews(e.target.value)} inputMode="numeric" placeholder="100" /></label>
        <label>Maximum price<input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} inputMode="decimal" placeholder="20" /></label>
        <label>Language code<input value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="en" /></label>
        <label>Series<input value={series} onChange={(e) => setSeries(e.target.value)} placeholder="Witcher" /></label>
        <label className="check-line"><input type="checkbox" checked={linuxOnly} onChange={(e) => setLinuxOnly(e.target.checked)} /> Linux support</label>
        <label className="check-line"><input type="checkbox" checked={inDevelopment} onChange={(e) => setInDevelopment(e.target.checked)} /> In development</label>
      </div>
      <div className="results-heading">
        <div>
          <span className="eyebrow">Results</span>
          <h2>{integer(filtered.length)} matching products</h2>
        </div>
      </div>
      <section className="product-grid" aria-label="Advanced search results">
        {filtered.slice(0, 48).map((product) => <ProductCard key={product.id} product={product} onSelect={onSelect} />)}
      </section>
    </section>
  )
}
