import { useEffect, useState, type ReactNode } from 'react'
import { ChartColumn, Download, LayoutGrid, Monitor, Moon, SlidersHorizontal, Sun } from 'lucide-react'
import { SiGithub } from '@icons-pack/react-simple-icons'
import { Link, useRoute } from '../router'
import { loadPriceHistory } from '../data'

type ThemePreference = 'auto' | 'light' | 'dark'
const THEME_KEY = 'gog-data-theme'

function storedTheme(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : 'auto'
  } catch {
    return 'auto'
  }
}

function themeIcon(preference: ThemePreference) {
  if (preference === 'light') return <Sun size={18} />
  if (preference === 'dark') return <Moon size={18} />
  return <Monitor size={18} />
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(storedTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolved = preference === 'auto' ? (media.matches ? 'dark' : 'light') : preference
      document.documentElement.dataset.theme = resolved
      document.documentElement.style.colorScheme = resolved
    }
    applyTheme()
    if (preference !== 'auto') return undefined
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [preference])

  const cycle = () => {
    const resolved = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
    const next = preference === 'auto' ? (resolved === 'dark' ? 'light' : 'dark') : preference === 'light' ? 'dark' : 'auto'
    if (next === 'auto') window.localStorage.removeItem(THEME_KEY)
    else window.localStorage.setItem(THEME_KEY, next)
    setPreference(next)
  }

  return { preference, cycle }
}

const NAV_TABS = [
  { to: '/', label: 'Catalog', icon: LayoutGrid },
  { to: '/insights', label: 'Insights', icon: ChartColumn },
  { to: '/advanced', label: 'Advanced search', icon: SlidersHorizontal },
]

function prefetchInsights() {
  import('../pages/Insights')
}

export function Layout({ children }: { children: ReactNode }) {
  const { path } = useRoute()
  const { preference, cycle } = useTheme()

  useEffect(() => {
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => { loadPriceHistory() }, { timeout: 4000 }) : window.setTimeout(() => { loadPriceHistory() }, 2000)
    return () => {
      if (window.cancelIdleCallback && typeof idle === 'number') window.cancelIdleCallback(idle)
      else window.clearTimeout(idle as number)
    }
  }, [])

  useEffect(() => {
    const heading = document.getElementById('page-heading')
    if (heading) heading.focus({ preventScroll: true })
  }, [path])
  const resolvedTheme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  const nextTheme = preference === 'auto' ? (resolvedTheme === 'dark' ? 'light' : 'dark') : preference === 'light' ? 'dark' : 'auto'

  const tabActive = (to: string) => {
    if (to === '/') return path === '/' || path.startsWith('/product')
    return path === to || path.startsWith(`${to}/`)
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#results">Skip to results</a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">GOG Data</Link>
          <nav className="nav-tabs" aria-label="Main navigation">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon
              const active = tabActive(tab.to)
              return (
                <Link key={tab.to} to={tab.to} className={`nav-tab${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onMouseEnter={tab.to === '/insights' ? prefetchInsights : undefined} onFocus={tab.to === '/insights' ? prefetchInsights : undefined}>
                  <Icon size={17} aria-hidden="true" />
                  <span className="nav-label">{tab.label}</span>
                </Link>
              )
            })}
          </nav>
          <div className="nav-actions">
            <a className="icon-button" href="https://github.com/DataScoopers/GOG-Data" target="_blank" rel="noreferrer" title="GitHub repository" aria-label="GitHub repository">
              <SiGithub size={18} />
            </a>
            <a className="icon-button" href="https://github.com/DataScoopers/GOG-Data/releases/latest" target="_blank" rel="noreferrer" title="Download dataset" aria-label="Download dataset">
              <Download size={18} />
            </a>
            <button className="icon-button" type="button" onClick={cycle} title={`Theme: ${preference}. Switch to ${nextTheme}.`} aria-label={`Theme: ${preference}. Switch to ${nextTheme}.`}>
              {themeIcon(preference)}
            </button>
          </div>
        </div>
      </header>
      <main className="page-main">{children}</main>
      <footer className="footer">
        <div className="footer-inner">
          <p>
            Independent dataset project. Not affiliated with or endorsed by GOG, CD PROJEKT,
            or any game publisher. Store content and trademarks belong to their owners.
          </p>
          <p>Long descriptions, review text, changelogs, and downloaded media are not redistributed.</p>
          <p className="footer-links">
            <a href="https://github.com/DataScoopers/GOG-Data" target="_blank" rel="noreferrer">Repository</a>
            <a href="https://github.com/DataScoopers/GOG-Data/releases/latest" target="_blank" rel="noreferrer">Releases</a>
            <a href="https://github.com/DataScoopers/GOG-Data/blob/master/LICENSE" target="_blank" rel="noreferrer">License</a>
            <a href="https://github.com/DataScoopers/GOG-Data/blob/master/DATA_LICENSE.md" target="_blank" rel="noreferrer">Data license</a>
          </p>
        </div>
      </footer>
    </div>
  )
}
