import { X } from 'lucide-react'
import { useRoute } from '../router'
import type { Filters } from '../search'
import { languageName } from '../lang'
import { typeLabel } from '../data'

interface ChipSpec {
  keys: string[]
  label: string
}

export function describeFilters(filters: Filters): ChipSpec[] {
  const chips: ChipSpec[] = []
  const add = (keys: string[], label: string) => chips.push({ keys, label })
  if (filters.q) add(['q'], `Search: ${filters.q}`)
  if (filters.type) add(['type'], `Type: ${typeLabel(filters.type)}`)
  if (filters.genre) add(['genre'], `Genre: ${filters.genre}`)
  if (filters.os.length) add(['os'], `Platform: ${filters.os.map((os) => os === 'macos' ? 'macOS' : os.charAt(0).toUpperCase() + os.slice(1)).join(', ')}`)
  if (filters.price) {
    const labels: Record<string, string> = { deals: 'Discounted', free: 'Free', paid: 'Paid', coming: 'Coming soon' }
    add(['price'], `Price: ${labels[filters.price] || filters.price}`)
  }
  if (filters.from || filters.to) add(['from', 'to'], `Released ${filters.from || 'any time'} to ${filters.to || 'any time'}`)
  if (filters.minPrice) add(['minPrice'], `Min price $${filters.minPrice}`)
  if (filters.maxPrice) add(['maxPrice'], `Max price $${filters.maxPrice}`)
  if (filters.minRating) add(['minRating'], `Min rating ${filters.minRating}`)
  if (filters.minReviews) add(['minReviews'], `Min reviews ${filters.minReviews}`)
  if (filters.minDiscount) add(['minDiscount'], `Min discount ${filters.minDiscount}%`)
  if (filters.lang) add(['lang'], `Language: ${languageName(filters.lang)}`)
  if (filters.dev) add(['dev'], `Developer: ${filters.dev}`)
  if (filters.pub) add(['pub'], `Publisher: ${filters.pub}`)
  if (filters.tag) add(['tag'], `Tag: ${filters.tag}`)
  if (filters.series) add(['series'], `Series: ${filters.series}`)
  if (filters.feature) add(['feature'], `Feature: ${filters.feature}`)
  if (filters.tech) add(['tech'], `Technology: ${filters.tech}`)
  if (filters.age) add(['age'], `Age rating: ${filters.age}`)
  return chips
}

export function FilterChips({ filters }: { filters: Filters }) {
  const { setParams } = useRoute()
  const chips = describeFilters(filters)
  if (!chips.length) return null
  return (
    <div className="active-filters" aria-label="Active filters">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          className="filter-pill"
          aria-label={`Remove filter ${chip.label}`}
          title={`Remove filter ${chip.label}`}
          onClick={() => setParams(Object.fromEntries(chip.keys.map((key) => [key, undefined])))}
        >
          {chip.label}
          <X size={13} aria-hidden="true" />
        </button>
      ))}
      {chips.length > 1 ? (
        <button
          type="button"
          className="clear-all"
          onClick={() => setParams(Object.fromEntries(chips.flatMap((chip) => chip.keys).map((key) => [key, undefined])))}
        >
          Clear all
        </button>
      ) : null}
    </div>
  )
}
