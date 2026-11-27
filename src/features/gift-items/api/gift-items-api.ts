import { apiRequest } from '@/lib/api-client'
import type { AdminGiftItem, GiftItemBody, GiftItemList, GiftItemTab } from '@/features/gift-items/types'

const BASE = '/v1/admin/gift-items'

export const giftItemsApi = {
  /** The whole catalogue (no paging), `sortOrder` then creation order. */
  list: (tab: GiftItemTab, signal?: AbortSignal) =>
    apiRequest<GiftItemList>(tab === 'ALL' ? BASE : `${BASE}?active=${tab === 'ACTIVE'}`, { auth: true, signal }),
  create: (body: GiftItemBody) => apiRequest<AdminGiftItem>(BASE, { method: 'POST', auth: true, body }),
  /** Only the fields sent change; past gifts keep the name, icon and price they were sent with. */
  update: (id: string, patch: Partial<GiftItemBody>) =>
    apiRequest<AdminGiftItem>(`${BASE}/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: patch }),
}
