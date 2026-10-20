import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { POLL_INTERVAL_MS } from '@/lib/poll'
import { payoutsApi } from '@/features/payouts/api/payouts-api'
import type { PayoutTab } from '@/features/payouts/types'

export const payoutKeys = {
  all: ['admin', 'payouts'] as const,
  list: (tab: PayoutTab) => [...payoutKeys.all, 'list', tab] as const,
  detail: (id: string) => [...payoutKeys.all, 'detail', id] as const,
  pendingCount: () => [...payoutKeys.all, 'pending-count'] as const,
}

/** Creators request and other admins decide while the page is open: poll every 30 s like GĐ5 (NF-Q9). */
export function usePayoutList(tab: PayoutTab) {
  return useInfiniteQuery({
    queryKey: payoutKeys.list(tab),
    queryFn: ({ pageParam, signal }) => payoutsApi.list(tab, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: POLL_INTERVAL_MS,
  })
}

export function usePayout(id: string | undefined) {
  return useQuery({
    queryKey: payoutKeys.detail(id ?? ''),
    queryFn: ({ signal }) => payoutsApi.get(id!, signal),
    enabled: Boolean(id),
    refetchInterval: POLL_INTERVAL_MS,
  })
}

/** Badge beside "Rút tiền" in the sidebar and the count on the Chờ duyệt tab. */
export function usePendingPayoutCount() {
  return useQuery({
    queryKey: payoutKeys.pendingCount(),
    queryFn: ({ signal }) => payoutsApi.pendingCount(signal),
    refetchInterval: POLL_INTERVAL_MS,
    staleTime: POLL_INTERVAL_MS,
  })
}
