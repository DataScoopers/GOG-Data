import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

interface Location {
  path: string
  search: string
}

function read(): Location {
  const full = window.location.pathname
  const path = (full.startsWith(BASE) ? full.slice(BASE.length) : full).replace(/\/+$/, '')
  return { path: path || '/', search: window.location.search }
}

let current = read()
const listeners = new Set<() => void>()

function emit() {
  current = read()
  listeners.forEach((listener) => listener())
}

window.addEventListener('popstate', emit)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function navigate(to: string, replace = false) {
  const previous = current.path
  const url = `${BASE}${to}`
  if (replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)
  emit()
  if (!replace && previous !== current.path) window.scrollTo({ top: 0 })
}

export function useRoute() {
  const location = useSyncExternalStore(subscribe, () => current)
  const params = new URLSearchParams(location.search)
  const setParams = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const query = next.toString()
    navigate(`${current.path === '/' ? '/' : current.path}${query ? `?${query}` : ''}`, true)
  }
  return { path: location.path, params, setParams }
}

export function Link({ to, onClick, children, ...rest }: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const handle = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target === '_blank') return
    event.preventDefault()
    navigate(to)
  }
  return <a href={`${BASE}${to}`} onClick={handle} {...rest}>{children}</a>
}
