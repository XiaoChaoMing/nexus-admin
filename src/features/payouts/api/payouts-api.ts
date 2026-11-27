import { apiRequest } from '@/lib/api-client'
import type { AdminPayout, BankAccount, PayoutPage, PayoutTab, PendingCount } from '@/features/payouts/types'

export const PAYOUT_PAGE_SIZE = 20

const BASE = '/v1/admin/payouts'
const enc = encodeURIComponent

export const payoutsApi = {
  /** `REQUESTED` oldest first, the other tabs newest first; `nextCursor` null on the last page. */
  list: (status: PayoutTab, cursor: string | null, signal?: AbortSignal) => {
    const query = new URLSearchParams({ status, limit: String(PAYOUT_PAGE_SIZE) })
    if (cursor) query.set('cursor', cursor)
    return apiRequest<PayoutPage>(`${BASE}?${query}`, { auth: true, signal })
  },
  pendingCount: (signal?: AbortSignal) => apiRequest<PendingCount>(`${BASE}/pending-count`, { auth: true, signal }),
  get: (id: string, signal?: AbortSignal) => apiRequest<AdminPayout>(`${BASE}/${enc(id)}`, { auth: true, signal }),
  /** Full account number; billing writes `PAYOUT_BANK_INFO_VIEWED` to the audit log on every call. */
  bankAccount: (id: string) => apiRequest<BankAccount>(`${BASE}/${enc(id)}/bank-account`, { auth: true }),
  /** Hands the payout to the provider: `PROCESSING` (manual), or 503 PROVIDER_UNAVAILABLE leaving it `APPROVED`. */
  approve: (id: string) => apiRequest<AdminPayout>(`${BASE}/${enc(id)}/approve`, { method: 'POST', auth: true }),
  reject: (id: string, reason: string) => apiRequest<AdminPayout>(`${BASE}/${enc(id)}/reject`, { method: 'POST', auth: true, body: { reason } }),
  /** `PROCESSING` → `PAID` with the bank transfer reference. */
  markPaid: (id: string, reference: string) =>
    apiRequest<AdminPayout>(`${BASE}/${enc(id)}/mark-paid`, { method: 'POST', auth: true, body: { reference } }),
  /** `APPROVED`/`PROCESSING` → `FAILED`; billing credits the held amount back. */
  markFailed: (id: string, reason: string) =>
    apiRequest<AdminPayout>(`${BASE}/${enc(id)}/mark-failed`, { method: 'POST', auth: true, body: { reason } }),
}
