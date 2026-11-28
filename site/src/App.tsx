import { Suspense, lazy, useEffect, useState } from 'react'
import { loadProducts, type Product, type Stats } from './data'
import { navigate, useRoute } from './router'
import { Layout } from './components/Layout'
import { Catalog } from './pages/Catalog'
import { AdvancedSearch } from './pages/AdvancedSearch'
import { ProductPage } from './pages/ProductPage'

const Insights = lazy(() => import('./pages/Insights'))

function LoadingState() {
  return (
    <div className="container narrow-state">
      <div className="loader" aria-hidden="true" />
      <p>Loading product data.</p>
    </div>
  )
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="container narrow-state">
      <h1>Dataset not available</h1>
      <p className="muted-line">{message}</p>
      <p className="muted-line">Run the snapshot build and site export before starting the local dev server.</p>
    </div>
  )
}

function Routes({ products, stats, snapshotDate }: { products: Product[]; stats: Stats; snapshotDate: string }) {
  const { path, params } = useRoute()

  useEffect(() => {
    if (path === '/' && params.get('view') === 'insights') {
      navigate('/insights', true)
    }
  }, [path, params])

  if (path === '/' && params.get('view') === 'insights') return null

  if (path === '/insights') {
    return (
      <Suspense fallback={<div className="container route-loading"><div className="loader" aria-hidden="true" /></div>}>
        <Insights products={products} stats={stats} />
      </Suspense>
    )
  }
  if (path === '/advanced') return <AdvancedSearch products={products} stats={stats} />
  const match = path.match(/^\/product\/(\d+)/)
  if (match) return <ProductPage products={products} stats={stats} id={Number(match[1])} />
  if (path !== '/') {
    return (
      <div className="container narrow-state">
        <h1>Page not found</h1>
        <p className="muted-line">This page does not exist.</p>
      </div>
    )
  }
  return <Catalog products={products} stats={stats} snapshotDate={snapshotDate} />
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [snapshotDate, setSnapshotDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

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

  return (
    <Layout>
      {loading ? <LoadingState /> : error || !stats ? <ErrorState message={error || 'The data file could not be read.'} /> : (
        <Routes products={products} stats={stats} snapshotDate={snapshotDate} />
      )}
    </Layout>
  )
}
