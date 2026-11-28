import { ChevronDown } from 'lucide-react'
import type { ReactNode, SelectHTMLAttributes } from 'react'

export function Select({ children, className, ...rest }: { children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={`select-wrap${className ? ` ${className}` : ''}`}>
      <select {...rest}>{children}</select>
      <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
    </span>
  )
}
