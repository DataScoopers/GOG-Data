import { useRef, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function CardScroller({ children, label }: { children: ReactNode; label: string }) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const scrollBy = (direction: number) => {
    const track = trackRef.current
    if (track) track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' })
  }
  return (
    <div className="card-scroller">
      <button className="scroll-button left" type="button" aria-label={`Scroll ${label} left`} title={`Scroll ${label} left`} onClick={() => scrollBy(-1)}>
        <ChevronLeft size={18} />
      </button>
      <div className="scroller-track" ref={trackRef}>
        {children}
      </div>
      <button className="scroll-button right" type="button" aria-label={`Scroll ${label} right`} title={`Scroll ${label} right`} onClick={() => scrollBy(1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
