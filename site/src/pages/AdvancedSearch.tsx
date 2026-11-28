import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, Monitor, SlidersHorizontal } from 'lucide-react'
import { SiApple, SiLinux } from '@icons-pack/react-simple-icons'
import type { Product, Stats } from '../data'
import { integer } from '../data'
import { useRoute } from '../router'
import { filtersFromParams } from '../search'
import { languageName } from '../lang'
import { ResultsList, ResultsToolbar, useFiltered } from '../components/Results'
import { FilterChips } from '../components/FilterChips'
import { Select } from '../components/Select'
import { RESET_KEYS } from './Catalog'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="filter-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

export function AdvancedSearch({ products, stats }: { products: Product[]; stats: Stats }) {
  const { params, setParams } = useRoute()

  useEffect(() => {
    document.title = 'Advanced search - GOG Data'
  }, [])

  const rawFilters = useMemo(() => filtersFromParams(params), [params])
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeCount = useMemo(() => Object.entries(rawFilters).filter(([key, value]) => {
    if (key === 'sort' || key === 'dir') return false
    return Array.isArray(value) ? value.length > 0 : value !== ''
  }).length, [rawFilters])
  const deferredQuery = useDeferredValue(rawFilters.q)
  const filters = useMemo(() => ({ ...rawFilters, q: deferredQuery }), [rawFilters, deferredQuery])
  const filtered = useFiltered(products, filters)

  const genreOptions = useMemo(() => stats.topGenres.map((entry) => entry.name), [stats])
  const languageOptions = useMemo(() => stats.languages.map((entry) => entry.name), [stats])

  const set = (key: string, value: string | undefined) => setParams({ [key]: value || undefined })

  const toggleOs = (os: string) => {
    const next = rawFilters.os.includes(os) ? rawFilters.os.filter((entry) => entry !== os) : [...rawFilters.os, os]
    setParams({ os: next.length ? next.join(',') : undefined })
  }

  const reset = () => setParams(Object.fromEntries(RESET_KEYS.map((key) => [key, undefined])))

  const presets: Array<{ label: string; from: string; to: string }> = [
    { label: 'Last year', from: '2025-01-01', to: '2025-12-31' },
    { label: '2020s', from: '2020-01-01', to: '2029-12-31' },
    { label: '2010s', from: '2010-01-01', to: '2019-12-31' },
    { label: 'Before 2000', from: '', to: '1999-12-31' },
  ]

  return (
    <div className="container advanced-layout">
      <button
        type="button"
        className="filters-toggle"
        aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen((open) => !open)}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filters{activeCount ? ` (${activeCount})` : ''}
        <ChevronDown size={16} aria-hidden="true" className="filters-toggle-chevron" />
      </button>
      <aside className={`advanced-sidebar${filtersOpen ? ' open' : ''}`}>
        <div className="advanced-sidebar-head">
          <h2>Filters</h2>
          <button type="button" className="button secondary small" onClick={reset}>Reset</button>
        </div>

        <Section title="Text">
          <label className="field">
            <span>Search</span>
            <input type="search" value={rawFilters.q} onChange={(e) => set('q', e.target.value)} placeholder="Title, developer, tag" />
          </label>
        </Section>

        <Section title="Release">
          <div className="field-row">
            <label className="field">
              <span>From</span>
              <input type="date" value={rawFilters.from} onChange={(e) => set('from', e.target.value)} />
            </label>
            <label className="field">
              <span>To</span>
              <input type="date" value={rawFilters.to} onChange={(e) => set('to', e.target.value)} />
            </label>
          </div>
          <div className="preset-row">
            {presets.map((preset) => (
              <button key={preset.label} type="button" className="chip-button" onClick={() => setParams({ from: preset.from || undefined, to: preset.to || undefined })}>
                {preset.label}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Price">
          <div className="field-row">
            <label className="field">
              <span>Min dollars</span>
              <input type="number" min="0" step="1" value={rawFilters.minPrice} onChange={(e) => set('minPrice', e.target.value)} placeholder="0" />
            </label>
            <label className="field">
              <span>Max dollars</span>
              <input type="number" min="0" step="1" value={rawFilters.maxPrice} onChange={(e) => set('maxPrice', e.target.value)} placeholder="60" />
            </label>
          </div>
          <label className="check-line">
            <input type="checkbox" checked={rawFilters.price === 'deals'} onChange={(e) => set('price', e.target.checked ? 'deals' : undefined)} />
            Discounted only
          </label>
          <label className="check-line">
            <input type="checkbox" checked={rawFilters.price === 'free'} onChange={(e) => set('price', e.target.checked ? 'free' : undefined)} />
            Free only
          </label>
        </Section>

        <Section title="Quality">
          <label className="field">
            <span>Minimum rating</span>
            <Select value={rawFilters.minRating} onChange={(e) => set('minRating', e.target.value)}>
              <option value="">Any rating</option>
              <option value="3">3.0</option>
              <option value="3.5">3.5</option>
              <option value="4">4.0</option>
              <option value="4.5">4.5</option>
            </Select>
          </label>
          <label className="field">
            <span>Minimum reviews</span>
            <input type="number" min="0" value={rawFilters.minReviews} onChange={(e) => set('minReviews', e.target.value)} placeholder="100" />
          </label>
          <label className="field">
            <span>Minimum discount</span>
            <Select value={rawFilters.minDiscount} onChange={(e) => set('minDiscount', e.target.value)}>
              <option value="">Any discount</option>
              <option value="10">10%</option>
              <option value="25">25%</option>
              <option value="50">50%</option>
              <option value="75">75%</option>
            </Select>
          </label>
        </Section>

        <Section title="Platform">
          <label className="check-line">
            <input type="checkbox" checked={rawFilters.os.includes('windows')} onChange={() => toggleOs('windows')} />
            <Monitor size={14} aria-hidden="true" /> Windows
          </label>
          <label className="check-line">
            <input type="checkbox" checked={rawFilters.os.includes('macos')} onChange={() => toggleOs('macos')} />
            <SiApple size={14} aria-hidden="true" /> macOS
          </label>
          <label className="check-line">
            <input type="checkbox" checked={rawFilters.os.includes('linux')} onChange={() => toggleOs('linux')} />
            <SiLinux size={14} aria-hidden="true" /> Linux
          </label>
        </Section>

        <Section title="Type">
          <label className="field">
            <span>Type</span>
            <Select value={rawFilters.type} onChange={(e) => set('type', e.target.value)}>
              <option value="">All types</option>
              <option value="game">Games</option>
              <option value="pack">Packs</option>
              <option value="dlc">DLC</option>
              <option value="extras">Extras</option>
            </Select>
          </label>
        </Section>

        <Section title="Genre">
          <label className="field">
            <span>Genre</span>
            <Select value={rawFilters.genre} onChange={(e) => set('genre', e.target.value)}>
              <option value="">All genres</option>
              {genreOptions.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
            </Select>
          </label>
        </Section>

        <Section title="Language">
          <label className="field">
            <span>Language</span>
            <Select value={rawFilters.lang} onChange={(e) => set('lang', e.target.value)}>
              <option value="">Any language</option>
              {languageOptions.map((code) => <option key={code} value={code}>{languageName(code)}</option>)}
            </Select>
          </label>
        </Section>

        <Section title="People and content">
          <label className="field">
            <span>Developer</span>
            <input type="text" value={rawFilters.dev} onChange={(e) => set('dev', e.target.value)} placeholder="Studio name" />
          </label>
          <label className="field">
            <span>Publisher</span>
            <input type="text" value={rawFilters.pub} onChange={(e) => set('pub', e.target.value)} placeholder="Publisher name" />
          </label>
          <label className="field">
            <span>Tag</span>
            <input type="text" value={rawFilters.tag} onChange={(e) => set('tag', e.target.value)} placeholder="Atmospheric" />
          </label>
          <label className="field">
            <span>Series</span>
            <input type="text" value={rawFilters.series} onChange={(e) => set('series', e.target.value)} placeholder="Witcher" />
          </label>
          <label className="field">
            <span>Feature</span>
            <Select value={rawFilters.feature} onChange={(e) => set('feature', e.target.value)}>
              <option value="">Any feature</option>
              {stats.topFeatures.map((entry) => <option key={entry.name} value={entry.name}>{entry.name}</option>)}
            </Select>
          </label>
          <label className="field">
            <span>Technology</span>
            <input type="text" value={rawFilters.tech} onChange={(e) => set('tech', e.target.value)} placeholder="DOSBox" />
          </label>
          <label className="field">
            <span>Age rating</span>
            <input type="text" value={rawFilters.age} onChange={(e) => set('age', e.target.value)} placeholder="PEGI" />
          </label>
        </Section>
      </aside>

      <div className="advanced-results">
        <div className="page-header">
          <h1>Advanced search</h1>
          <p className="muted-line">{integer(filtered.length)} of {integer(products.length)} products match</p>
        </div>
        <FilterChips filters={rawFilters} />
        <ResultsToolbar count={filtered.length} query={rawFilters.q} rows={filtered} />
        <ResultsList products={filtered} query={rawFilters.q} resetFilters={reset} />
      </div>
    </div>
  )
}
