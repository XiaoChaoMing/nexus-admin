import { apiRequest } from '@/lib/api-client'
import type { OrderPage, OrderStatus } from '@/features/payment-review/types'

export type OrderQuery = {
  needsReview?: boolean
  statuses?: readonly OrderStatus[]
  /** Case-insensitive prefix of `invoiceNumber` (letters and digits only, ≤ 32). */
  q?: string
  cursor?: string | null
  limit: number
}

export const ordersApi = {
  /** `GET /v1/admin/checkout-orders`, newest first. */
  list: ({ needsReview, statuses, q, cursor, limit }: OrderQuery, signal?: AbortSignal) => {
    const query = new URLSearchParams({ limit: String(limit) })
    if (needsReview !== undefined) query.set('needsReview', String(needsReview))
    if (statuses?.length) query.set('status', statuses.join(','))
    if (q) query.set('q', q)
    if (cursor) query.set('cursor', cursor)
    return apiRequest<OrderPage>(`/v1/admin/checkout-orders?${query}`, { auth: true, signal })
  },
}
