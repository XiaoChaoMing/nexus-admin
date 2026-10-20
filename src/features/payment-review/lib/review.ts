import type { OrderQuery, ordersApi } from '@/features/payment-review/api/orders-api'
import { isApiError } from '@/lib/api-error'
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

/** One source of rows: late payments for another tier (`needsReview`) or amount mismatches (`failureReason`). */
export type ReviewStream = Omit<OrderQuery, 'cursor' | 'q'>

const REVIEW_PAGE = 20

export function reviewStreams(status: ReviewStatusFilter): ReviewStream[] {
  const lateTier: ReviewStream = { needsReview: true, statuses: status === 'PAID' ? ['PAID'] : undefined, limit: REVIEW_PAGE }
  const mismatch: ReviewStream = { statuses: ['FAILED'], failureReasons: ['AMOUNT_MISMATCH'], limit: REVIEW_PAGE }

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

/** Next page of the merged list: one page of every stream that still has rows, merged newest first, de-duplicated by id. */
export async function fetchReviewPage(
  streams: ReviewStream[],
  cursor: ReviewCursor,
  q: string,
  fetchPage: (query: OrderQuery) => Promise<OrderPage>,
): Promise<ReviewPage> {
  const results = await Promise.all(
    streams.map(async (stream, i): Promise<{ items: AdminOrder[]; next: string | false }> => {
      const at = cursor[i] ?? null
      if (at === false) return { items: [], next: false }

      const page = await fetchPage({ ...stream, q: q || undefined, cursor: at })
      return { items: page.items, next: page.nextCursor ?? false }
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

/**
 * One order by invoice number: `GET /v1/admin/checkout-orders/{invoice}`. On 404 / 405 (also what a billing without that
 * route answers) the list is asked instead, where a whole invoice number matches exactly.
 */
export async function findOrder(
  invoice: string,
  api: Pick<typeof ordersApi, 'get' | 'list'>,
  signal?: AbortSignal,
): Promise<AdminOrder | null> {
  try {
    return await api.get(invoice, signal)
  } catch (err) {
    if (!isApiError(err) || (err.status !== 404 && err.status !== 405)) throw err
  }

  const page = await api.list({ q: invoice, limit: 5 }, signal)
  return page.items.find((o) => o.invoiceNumber.toUpperCase() === invoice.toUpperCase()) ?? null
}
