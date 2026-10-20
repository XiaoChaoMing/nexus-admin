import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { POLL_INTERVAL_MS } from '@/lib/poll'
import { ordersApi } from '@/features/payment-review/api/orders-api'
import { fetchReviewPage, findOrder, reviewNote, reviewStreams, type ReviewCursor } from '@/features/payment-review/lib/review'
import type { ReviewFilters } from '@/features/payment-review/types'

export const reviewKeys = {
  all: ['admin', 'checkout-orders'] as const,
  list: (filters: ReviewFilters) => [...reviewKeys.all, 'review', filters] as const,
  invoice: (invoice: string) => [...reviewKeys.all, 'invoice', invoice] as const,
}

/** Orders to look at (late money for another tier, amount mismatches), newest first; polled every 30 s. */
export function useReviewOrders(filters: ReviewFilters) {
  const streams = reviewStreams(filters.status)

  return useInfiniteQuery({
    queryKey: reviewKeys.list(filters),
    queryFn: ({ pageParam, signal }) => fetchReviewPage(streams, pageParam, filters.q, (query) => ordersApi.list(query, signal)),
    initialPageParam: streams.map(() => null) as ReviewCursor,
    getNextPageParam: (last) => last.next,
    refetchInterval: POLL_INTERVAL_MS,
  })
}

/** One order by invoice number, kept only when it still belongs on this page. */
export function useReviewOrder(invoice: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.invoice(invoice ?? ''),
    queryFn: async ({ signal }) => {
      const order = await findOrder(invoice!, ordersApi, signal)
      return order && reviewNote(order) ? order : null
    },
    enabled: Boolean(invoice),
    refetchInterval: POLL_INTERVAL_MS,
  })
}
