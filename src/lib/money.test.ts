import { describe, expect, it } from 'vitest'
import { formatDateTime, formatShortDateTime, formatTimeDate } from '@/lib/format'
import { formatMoney } from '@/lib/money'

// Built from local wall-clock values so the assertions hold in any time zone.
const at = (y: number, mo: number, d: number, h: number, mi: number, s = 0) => new Date(y, mo - 1, d, h, mi, s).toISOString()
const plain = (s: string) => s.replace(/\s/g, ' ')

describe('formatMoney', () => {
  it('writes đồng with Vietnamese grouping and keeps the sign of a negative balance', () => {
    expect(plain(formatMoney({ amount: 100000, currency: 'VND' }, 'vi-VN'))).toBe('100.000 ₫')
    expect(plain(formatMoney(56050, 'vi-VN'))).toBe('56.050 ₫')
    expect(plain(formatMoney({ amount: -70000, currency: 'VND' }, 'vi-VN'))).toMatch(/^-70\.000 ₫$/)
    expect(formatMoney({ amount: 100000, currency: 'VND' }, 'en-US')).toBe('₫100,000')
  })
})

describe('GĐ6 date formats', () => {
  it('formats table cells as day/month · time, adding the year only outside the current one', () => {
    const now = new Date(2026, 11, 2)
    expect(formatShortDateTime(at(2026, 10, 16, 20, 30), 'vi-VN', now)).toBe('16/10 · 20:30')
    expect(formatShortDateTime(at(2025, 12, 31, 23, 5), 'vi-VN', now)).toBe('31/12/2025 · 23:05')
    expect(formatShortDateTime(at(2025, 12, 31, 23, 5), 'en-US', now)).toBe('12/31/2025 · 23:05')
    expect(formatShortDateTime(null)).toBe('')
  })

  it('puts the time before the date in panels, with seconds on demand', () => {
    expect(formatDateTime(at(2026, 10, 16, 20, 30), 'vi-VN')).toBe('20:30, 16/10/2026')
    expect(formatTimeDate(at(2026, 10, 16, 20, 30), {}, 'vi-VN')).toBe('20:30, 16/10/2026')
    expect(formatTimeDate(at(2026, 10, 16, 20, 40, 12), { seconds: true }, 'vi-VN')).toBe('20:40:12, 16/10/2026')
    expect(formatTimeDate(at(2026, 10, 16, 9, 5), {}, 'en-US')).toBe('09:05, 10/16/2026')
  })
})
