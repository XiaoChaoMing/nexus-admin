import { isApiError } from '@/lib/api-error'
import { describeError } from '@/lib/error-message'
import type { ActionErrorMessage } from '@/features/admin-actions/lib/action-errors'
import { PAYOUT_TABS, type AdminPayout, type PayoutTab } from '@/features/payouts/types'

/** `/payouts?status=` → tab; anything unknown is the default queue (Chờ duyệt). */
export function parsePayoutTab(params: URLSearchParams): PayoutTab {
  const raw = params.get('status')
  return PAYOUT_TABS.find((tab) => tab === raw) ?? 'REQUESTED'
}

/** Tab → URL search (the default tab is omitted so plain `/payouts` stays canonical). */
export function payoutTabSearch(tab: PayoutTab): string {
  return tab === 'REQUESTED' ? '' : `?status=${tab}`
}

/** "••••••6789" — billing only ever sends the last 4 digits outside the audited endpoint. */
export function maskedAccount(last4: string): string {
  return `••••••${last4}`
}

/** Table cell "VCB ••••6789". */
export function bankShort(bank: AdminPayout['bank']): string {
  return `${bank.code} ••••${bank.last4}`
}

/**
 * A VOID after the request can leave the balance under the amount (TSD GĐ6 S11): approving is still allowed (the
 * balance goes negative), the screen warns. Only meaningful while the request is open.
 */
export function isUnderfunded(payout: Pick<AdminPayout, 'status' | 'amount' | 'balance'>): boolean {
  return payout.status === 'REQUESTED' && payout.balance.amount < payout.amount.amount
}

export type PayoutOperation = 'approve' | 'reject' | 'bankAccount'

/**
 * Errors of the payout endpoints (TSD GĐ6 §5.2, §7) → message keys. A short reason stays in the dialog; another admin
 * having decided first (409 INVALID_STATE) or a vanished request (404) reloads; a failed decryption (500) has its own
 * message on the bank account; everything else uses the generic mapping.
 */
export function describePayoutError(err: unknown, op: PayoutOperation): ActionErrorMessage {
  const generic = (message: { key: string; values?: Record<string, unknown> }, field = false, stale = false): ActionErrorMessage => ({
    ...message,
    field,
    stale,
  })

  if (!isApiError(err)) return generic(describeError(err))

  if (err.code === 'VALIDATION_FAILED' && op === 'reject') {
    const reason = err.details.reason
    if (reason === 'LENGTH' || reason === 'REQUIRED') return generic({ key: 'common:reason.length' }, true)
    return generic({ key: 'common:errors.VALIDATION_FAILED' }, true)
  }
  if (err.status === 404) return generic({ key: 'payouts:errors.notFound' }, false, true)
  if (err.code === 'INVALID_STATE' || err.status === 409) return generic({ key: 'payouts:errors.alreadyProcessed' }, false, true)
  if (op === 'bankAccount' && err.status === 500) return generic({ key: 'payouts:bank.decryptError' })

  return generic(describeError(err))
}
