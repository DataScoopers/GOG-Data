import { Monitor } from 'lucide-react'
import { SiApple, SiLinux } from '@icons-pack/react-simple-icons'
import type { Product } from '../data'

export function PlatformIcons({ product, size = 15 }: { product: Product; size?: number }) {
  return (
    <span className="platform-icons">
      {product.windows ? <Monitor size={size} aria-label="Windows" role="img" /> : null}
      {product.macos ? <SiApple size={size} aria-label="macOS" role="img" /> : null}
      {product.linux ? <SiLinux size={size} aria-label="Linux" role="img" /> : null}
    </span>
  )
}
