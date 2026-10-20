import type { Money } from '@/lib/money'

/** `PayoutRequest` states (TSD GĐ6 §6.13): Admin approves (= paid out manually) or rejects with a reason. */
export type PayoutStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED'
export const PAYOUT_STATUSES: readonly PayoutStatus[] = ['REQUESTED', 'APPROVED', 'REJECTED']

/** Tabs of the queue: Chờ duyệt (default, oldest first) · Đã chi trả · Bị từ chối · Tất cả (newest first). */
export type PayoutTab = PayoutStatus | 'ALL'
export const PAYOUT_TABS: readonly PayoutTab[] = ['REQUESTED', 'APPROVED', 'REJECTED', 'ALL']

export type ChannelRef = { id: string; handle: string; displayName: string; avatarUrl: string | null }

/** `AdminPayout` (§5.1): `Payout` + channel with its owner, the channel balance and what is still available. */
export type AdminPayout = {
  id: string
  code: string
  amount: Money
  bank: { code: string; name: string; last4: string; accountName: string | null }
  status: PayoutStatus
  rejectReason: string | null
  createdAt: string
  reviewedAt: string | null
  channel: ChannelRef & { ownerId: string }
  /** Σ CREDIT − Σ DEBIT of the channel ledger; can be negative after a VOID. */
  balance: Money
  /** balance − Σ amounts still REQUESTED. */
  available: Money
  reviewedBy: { id: string } | null
}

export type PayoutPage = { items: AdminPayout[]; nextCursor: string | null }

export type PendingCount = { requested: number }

/** Decrypted account (`GET …/bank-account`, `Cache-Control: no-store`); every call is audited. */
export type BankAccount = { bankCode: string; bankName: string; accountNumber: string; accountName: string }
