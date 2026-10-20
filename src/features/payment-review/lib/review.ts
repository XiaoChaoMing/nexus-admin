import type { OrderQuery } from '@/features/payment-review/api/orders-api'
import {
  REVIEW_STATUS_FILTERS,
  type AdminOrder,
  type OrderPage,
  type ReviewFilters,
  type ReviewStatusFilter,
} from '@/features/payment-review/types'

/** billing accepts `q` = `^[A-Za-z0-9]{1,32}$` (otherwise `400 q = FORMAT`). */
const INVOICE_PREFIX = /^[A-Za-z0-9]{1,32}$/

export function isInvoicePrefix(value: string): boolean {
  return INVOICE_PREFIX.test(value)
}

/** `/payments/review?status=&q=` → filters; unknown status → Tất cả, an invalid code is dropped. */
export function parseReviewFilters(params: URLSearchParams): ReviewFilters {
  const raw = params.get('status')
  const q = (params.get('q') ?? '').trim()

  return { status: REVIEW_STATUS_FILTERS.find((s) => s === raw) ?? 'ALL', q: isInvoicePrefix(q) ? q.toUpperCase() : '' }
}

export function reviewFiltersSearch(filters: ReviewFilters): string {
  const params = new URLSearchParams()
  if (filters.status !== 'ALL') params.set('status', filters.status)
  if (filters.q) params.set('q', filters.q)
  const search = params.toString()

  return search ? `?${search}` : ''
}

export function isAmountMismatch(order: Pick<AdminOrder, 'status' | 'failureReason'>): boolean {
  return order.status === 'FAILED' && order.failureReason === 'AMOUNT_MISMATCH'
}

/** Why the order is on this page: paid late for another tier (`needsReview`) or money that did not match the order. */
export function reviewNote(order: Pick<AdminOrder, 'status' | 'failureReason' | 'needsReview'>): 'lateTier' | 'amountMismatch' | null {
  if (order.needsReview) return 'lateTier'
  if (isAmountMismatch(order)) return 'amountMismatch'
  return null
}

/** When the money arrived: `paidAt`, or for a mismatch (never PAID) the moment billing recorded it. */
export function receivedAt(order: Pick<AdminOrder, 'paidAt' | 'updatedAt' | 'status' | 'failureReason'>): string | null {
  return order.paidAt ?? (isAmountMismatch(order) ? order.updatedAt : null)
}

/**
 * One source of rows. billing filters `needsReview` and `status` but not `failureReason`, so the amount mismatches are
 * read as FAILED orders and narrowed here (contract gap noted in the README).
 */
export type ReviewStream = { query: Omit<OrderQuery, 'cursor' | 'q'>; mismatchOnly: boolean }

const LATE_TIER_PAGE = 20
/** FAILED also holds declines and errors: read bigger pages so a mismatch page is rarely empty. */
const MISMATCH_PAGE = 50

export function reviewStreams(status: ReviewStatusFilter): ReviewStream[] {
  const lateTier: ReviewStream = {
    query: { needsReview: true, statuses: status === 'PAID' ? ['PAID'] : undefined, limit: LATE_TIER_PAGE },
    mismatchOnly: false,
  }
  const mismatch: ReviewStream = { query: { statuses: ['FAILED'], limit: MISMATCH_PAGE }, mismatchOnly: true }

  switch (status) {
    case 'PAID':
      return [lateTier]
    case 'FAILED':
      return [mismatch]
    default:
      return [lateTier, mismatch]
  }
}

/** Cursor of each stream: a string to continue, null for the first page, `false` once exhausted. */
export type ReviewCursor = (string | null | false)[]

export type ReviewPage = { items: AdminOrder[]; next: ReviewCursor | undefined }

/** Pages of FAILED orders skipped in one go while looking for a mismatch, so a page is not empty by accident. */
const MAX_SKIPPED_PAGES = 4

/**
 * Next page of the merged list: one page of every stream that still has rows (mismatch stream skipping pages without
 * a mismatch), merged newest first, de-duplicated by id.
 */
export async function fetchReviewPage(
  streams: ReviewStream[],
  cursor: ReviewCursor,
  q: string,
  fetchPage: (query: OrderQuery) => Promise<OrderPage>,
): Promise<ReviewPage> {
  const results = await Promise.all(
    streams.map(async (stream, i): Promise<{ items: AdminOrder[]; next: string | false }> => {
      let at = cursor[i] ?? null
      if (at === false) return { items: [], next: false }

      for (let skipped = 0; ; skipped++) {
        const page = await fetchPage({ ...stream.query, q: q || undefined, cursor: at })
        const items = stream.mismatchOnly ? page.items.filter(isAmountMismatch) : page.items
        const next: string | false = page.nextCursor ?? false
        if (items.length > 0 || next === false || skipped >= MAX_SKIPPED_PAGES) return { items, next }
        at = next
      }
    }),
  )

  const seen = new Set<string>()
  const items = results
    .flatMap((r) => r.items)
    .filter((o) => !seen.has(o.id) && seen.add(o.id))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id))
  const next: ReviewCursor = results.map((r) => r.next)

  return { items, next: next.every((c) => c === false) ? undefined : next }
}
