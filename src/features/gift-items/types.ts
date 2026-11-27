import type { Money } from '@/lib/money'

/** Icon keys billing accepts (`entity.GiftIcons`, TSD 2026-11-27-donate §4.2); anything else is 400 `icon = ENUM`. */
export const GIFT_ICONS = ['heart', 'rose', 'star', 'fire', 'clap', 'cake', 'diamond', 'crown', 'trophy', 'rocket', 'car', 'castle'] as const
export type GiftIcon = (typeof GIFT_ICONS)[number]

/** `AdminGiftItem` (§4.5). `icon` stays a string so a key this console does not know yet still renders. */
export type AdminGiftItem = {
  id: string
  name: string
  price: Money
  icon: string
  sortOrder: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export type GiftItemList = { items: AdminGiftItem[] }

/** Tabs of the page: Tất cả · Đang bật (`?active=true`) · Đã tắt (`?active=false`). */
export type GiftItemTab = 'ALL' | 'ACTIVE' | 'INACTIVE'
export const GIFT_ITEM_TABS: readonly GiftItemTab[] = ['ALL', 'ACTIVE', 'INACTIVE']

/** Body of `POST /v1/admin/gift-items`; `PATCH` takes any subset. `price` is whole đồng. */
export type GiftItemBody = { name: string; price: number; icon: string; sortOrder: number; active: boolean }
