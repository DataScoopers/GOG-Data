export function parseAgeRating(raw: string): { system: string; value: string } {
  const match = raw.trim().match(/^([A-Za-z]+)\s+(.+)$/)
  if (!match) return { system: 'Rating', value: raw.trim() }
  const value = match[2].replace(/\+$/, '').trim()
  return { system: match[1].toUpperCase(), value: value || match[2] }
}

export function AgeBadge({ rating }: { rating: string }) {
  const { system, value } = parseAgeRating(rating)
  return (
    <span className="age-badge" title={rating}>
      <span className="age-system">{system}</span>
      <span className="age-value">{value}</span>
    </span>
  )
}
