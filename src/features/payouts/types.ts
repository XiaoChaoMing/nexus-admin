import type { Money } from '@/lib/money'

/**
 * Payout lifecycle (TSD 2026-11-27 §3): REQUESTED → APPROVED → PROCESSING → PAID, exits REJECTED (from REQUESTED) and
 * FAILED (from APPROVED or PROCESSING). APPROVED only lasts while the provider call failed; approving again retries it.
 */
export type PayoutStatus = 'REQUESTED' | 'APPROVED' | 'PROCESSING' | 'PAID' | 'REJECTED' | 'FAILED'

/**
 * Tabs of the queue: one per status (Chờ duyệt is the default, oldest first) plus Tất cả (newest first). APPROVED has no
 * tab: approving goes straight on to PROCESSING, and a payout stuck there shows as Đang chi trả with a retry banner.
 */
export type PayoutTab = Exclude<PayoutStatus, 'APPROVED'> | 'ALL'
export const PAYOUT_TABS: readonly PayoutTab[] = ['REQUESTED', 'PROCESSING', 'PAID', 'REJECTED', 'FAILED', 'ALL']

export type ChannelRef = { id: string; handle: string; displayName: string; avatarUrl: string | null }

/** `AdminPayout` (§5.1): `Payout` + channel with its owner, the channel balance and what is still available. */
export type AdminPayout = {
  id: string
  code: string
  amount: Money
  bank: { code: string; name: string; last4: string; accountName: string | null }
  status: PayoutStatus
  rejectReason: string | null
  /** `MANUAL` once handed to the provider (PROCESSING, PAID). */
  provider: string | null
  /** Bank transfer reference given on mark-paid. */
  providerRef: string | null
  failureReason: string | null
  createdAt: string
  reviewedAt: string | null
  paidAt: string | null
  /** When it was marked PAID or FAILED. */
  settledAt: string | null
  channel: ChannelRef & { ownerId: string }
  /** Σ CREDIT − Σ DEBIT of the channel ledger; can be negative after a VOID. */
  balance: Money
  /** balance − Σ amounts still held by open payouts. */
  available: Money
  reviewedBy: { id: string } | null
  /** Who marked it PAID or FAILED. */
  settledBy: { id: string } | null
}

export type PayoutPage = { items: AdminPayout[]; nextCursor: string | null }

export type PendingCount = { requested: number }

/** Decrypted account (`GET …/bank-account`, `Cache-Control: no-store`); every call is audited. */
export type BankAccount = { bankCode: string; bankName: string; accountNumber: string; accountName: string }
