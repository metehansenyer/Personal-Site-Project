import { describe, expect, it } from 'vitest'
import { formatMonth, formatPeriod } from './i18n'

describe('formatMonth', () => {
  it('uses short Turkish and English month names', () => {
    expect(formatMonth({ year: 2026, month: 1 }, 'tr')).toBe('Oca 2026')
    expect(formatMonth({ year: 2026, month: 8 }, 'tr')).toBe('Ağu 2026')
    expect(formatMonth({ year: 2026, month: 1 }, 'en')).toBe('Jan 2026')
  })
})

describe('formatPeriod', () => {
  it('marks an open period as ongoing', () => {
    expect(formatPeriod({ year: 2025, month: 12 }, null, 'tr')).toBe('Ara 2025 - Şimdi')
    expect(formatPeriod({ year: 2025, month: 12 }, null, 'en')).toBe('Dec 2025 - Now')
  })

  it('formats a closed period', () => {
    expect(formatPeriod({ year: 2026, month: 8 }, { year: 2026, month: 9 }, 'tr')).toBe(
      'Ağu 2026 - Eyl 2026',
    )
  })
})
