const ODD_CODES: Record<string, string> = {
  cn: 'zh-Hans',
  br: 'pt-BR',
  jp: 'ja',
  kr: 'ko',
  cz: 'cs',
  dk: 'da',
  gr: 'el',
  ua: 'uk',
  ae: 'ar',
  hu: 'hu',
  pl: 'pl',
  tr: 'tr',
  nl: 'nl',
  no: 'nb',
  se: 'sv',
  fi: 'fi',
  il: 'he',
  th: 'th',
  sk: 'sk',
  pt: 'pt',
  ro: 'ro',
  bg: 'bg',
  hr: 'hr',
  si: 'sl',
  ee: 'et',
  lv: 'lv',
  lt: 'lt',
  mx: 'es-MX',
  ar: 'es-AR',
  cl: 'es-CL',
  co: 'es-CO',
  pe: 'es-PE',
  ct: 'ca',
  bl: 'be',
}

let displayNames: Intl.DisplayNames | null = null

function names(): Intl.DisplayNames | null {
  if (!displayNames) {
    try {
      displayNames = new Intl.DisplayNames(['en'], { type: 'language' })
    } catch {
      displayNames = null
    }
  }
  return displayNames
}

export function languageName(code: string): string {
  const normalized = code.toLowerCase().replace(/_/g, '-')
  const instance = names()
  if (!instance) return code
  const candidates = [ODD_CODES[normalized] || normalized, normalized.split('-')[0]]
  for (const candidate of candidates) {
    try {
      const label = instance.of(candidate)
      if (label && label.toLowerCase() !== candidate && label.toLowerCase() !== normalized) {
        return label.charAt(0).toUpperCase() + label.slice(1)
      }
    } catch {
      // try next candidate
    }
  }
  return code
}
