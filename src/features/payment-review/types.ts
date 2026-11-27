import type { Money } from '@/lib/money'

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'FAILED' | 'EXPIRED' | 'VOIDED'
export type FailureReason = 'CANCELLED_BY_USER' | 'DECLINED' | 'EXPIRED' | 'AMOUNT_MISMATCH' | 'PROVIDER_ERROR' | 'UNKNOWN'
export type PaymentMethod = 'CARD' | 'BANK_TRANSFER' | 'NAPAS_BANK_TRANSFER'
/** TSD 2026-11-27 §4.5: a wallet top-up has no channel, tier or sub action. */
export type OrderType = 'SUBSCRIPTION' | 'TOPUP'

/** `AdminOrder` (TSD GĐ6 §5.1): `Order` + buyer id, subscription and PSP reference. The buyer is an id only. */
export type AdminOrder = {
  id: string
  invoiceNumber: string
  orderType: OrderType
  /** null for TOPUP (also `channel`, `tier`, `kind`). */
  channelId: string | null
  channel: { id: string; handle: string; displayName: string; avatarUrl: string | null } | null
  tier: { id: string; level: number; name: string; price: Money; active: boolean } | null
  kind: 'NEW' | 'RENEW' | null
  amount: Money
  paymentMethod: PaymentMethod | null
  status: OrderStatus
  failureReason: FailureReason | null
  needsReview: boolean
  periodDays: number
  expiresAt: string
  createdAt: string
  paidAt: string | null
  updatedAt: string
  userId: string
  subscriptionId: string | null
  pspRef: string | null
}

export type OrderPage = { items: AdminOrder[]; nextCursor: string | null }

/** Trạng thái filter of the page: Tất cả · Thành công (paid late, needs review) · Thất bại (amount mismatch). */
export type ReviewStatusFilter = 'ALL' | 'PAID' | 'FAILED'
export const REVIEW_STATUS_FILTERS: readonly ReviewStatusFilter[] = ['ALL', 'PAID', 'FAILED']

export type ReviewFilters = { status: ReviewStatusFilter; q: string }
