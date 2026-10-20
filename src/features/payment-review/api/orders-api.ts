import { apiRequest } from '@/lib/api-client'
import type { AdminOrder, FailureReason, OrderPage, OrderStatus } from '@/features/payment-review/types'

export type OrderQuery = {
  needsReview?: boolean
  statuses?: readonly OrderStatus[]
  /** ANDed with `statuses`. */
  failureReasons?: readonly FailureReason[]
  /** Case-insensitive; a whole `invoiceNumber` matches exactly, anything shorter is a prefix (letters and digits, ≤ 32). */
  q?: string
  cursor?: string | null
  limit: number
}

export const ordersApi = {
  /** `GET /v1/admin/checkout-orders`, newest first. */
  list: ({ needsReview, statuses, failureReasons, q, cursor, limit }: OrderQuery, signal?: AbortSignal) => {
    const query = new URLSearchParams({ limit: String(limit) })
    if (needsReview !== undefined) query.set('needsReview', String(needsReview))
    if (statuses?.length) query.set('status', statuses.join(','))
    if (failureReasons?.length) query.set('failureReason', failureReasons.join(','))
    if (q) query.set('q', q)
    if (cursor) query.set('cursor', cursor)
    return apiRequest<OrderPage>(`/v1/admin/checkout-orders?${query}`, { auth: true, signal })
  },
  /** `GET /v1/admin/checkout-orders/{id}`: `ref` is the order id or its invoice number (case-insensitive). */
  get: (ref: string, signal?: AbortSignal) =>
    apiRequest<AdminOrder>(`/v1/admin/checkout-orders/${encodeURIComponent(ref)}`, { auth: true, signal }),
}
