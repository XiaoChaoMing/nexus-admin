import { currentLocale } from '@/i18n'

/** Full date-time of panels and messages; the one format beside the short table one ("20:30, 16/10/2026"). */
export function formatDateTime(iso: string | null, locale = currentLocale()): string {
  return formatTimeDate(iso, {}, locale)
}

/**
 * A calendar date (`YYYY-MM-DD`, no time zone). Formatted in UTC so the day never shifts with the
 * browser's offset (new Date('2000-01-31') is midnight UTC, i.e. 30 Jan in America/*).
 */
export function formatCalendarDate(date: string | null, locale = currentLocale()): string {
  if (!date) return ''
  const ms = Date.parse(`${date}T00:00:00Z`)
  if (Number.isNaN(ms)) return date

  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(ms))
}

/** Whole years between a `YYYY-MM-DD` birth date and `today` (local calendar); null when unparsable. */
export function ageOn(birthDate: string | null, today = new Date()): number | null {
  const m = birthDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate) : null
  if (!m) return null

  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  let age = today.getFullYear() - y
  const month = today.getMonth() + 1
  if (month < mo || (month === mo && today.getDate() < d)) age -= 1

  return age < 0 ? null : age
}

/** Clock time with seconds ("20:14:05"), for chat evidence. */
export function formatClock(iso: string | null, locale = currentLocale()): string {
  if (!iso) return ''

  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(iso))
}

/** Elapsed time as "1:12:30" (or "4:05" under an hour); negative or unknown spans read "0:00". */
export function formatElapsed(totalSeconds: number): string {
  const s = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')

  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Whole number with the locale's grouping ("12.480" in Vietnamese). */
export function formatCount(value: number, locale = currentLocale()): string {
  return new Intl.NumberFormat(locale).format(value)
}

/** Day and month with the time, for table cells ("16/10 · 20:30"); the year only when it is not this year. */
export function formatShortDateTime(iso: string | null, locale = currentLocale(), now = new Date()): string {
  if (!iso) return ''
  const date = new Date(iso)
  const otherYear = date.getFullYear() !== now.getFullYear()
  // vi-VN writes "16-10" for day + month alone; keep the locale's order with a slash ("16/10", "10/16").
  const day = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: otherYear ? 'numeric' : undefined })
    .formatToParts(date)
    .filter((p) => p.type === 'day' || p.type === 'month' || p.type === 'year')
    .map((p) => p.value)
    .join('/')
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)

  return `${day} · ${time}`
}

/** Time first, then the full date, as the GĐ6 panels write it ("20:30, 16/10/2026"; with seconds "20:40:12, 16/10/2026"). */
export function formatTimeDate(iso: string | null, { seconds = false } = {}, locale = currentLocale()): string {
  if (!iso) return ''
  const date = new Date(iso)
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    hourCycle: 'h23',
  }).format(date)
  const day = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)

  return `${time}, ${day}`
}
