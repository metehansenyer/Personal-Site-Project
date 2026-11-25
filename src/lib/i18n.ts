/** Languages of the site. Turkish is served at `/`, English at `/en`. */
export const locales = ['tr', 'en'] as const
export type Locale = (typeof locales)[number]

/** Path of the home page in each language. */
export const localePath: Record<Locale, string> = { tr: '/', en: '/en' }

/** A value written once per language. */
export type Localized<T = string> = Record<Locale, T>

/** Calendar month, 1-based: `{ year: 2026, month: 1 }` is January 2026. */
export interface YearMonth {
  year: number
  month: number
}

const intlLocale: Localized = { tr: 'tr-TR', en: 'en-GB' }

/** "Oca 2026" / "Jan 2026". */
export function formatMonth(date: YearMonth, locale: Locale): string {
  const formatter = new Intl.DateTimeFormat(intlLocale[locale], {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return formatter.format(new Date(Date.UTC(date.year, date.month - 1, 1)))
}

const ongoing: Localized = { tr: 'Şimdi', en: 'Now' }

/** "Oca 2026 - Şimdi" for an open period, "Ağu 2026 - Eyl 2026" for a closed one. */
export function formatPeriod(start: YearMonth, end: YearMonth | null, locale: Locale): string {
  const to = end ? formatMonth(end, locale) : ongoing[locale]
  return `${formatMonth(start, locale)} - ${to}`
}
