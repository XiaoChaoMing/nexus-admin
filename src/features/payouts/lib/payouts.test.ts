import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api-error'
import {
  bankShort,
  describePayoutError,
  isUnderfunded,
  maskedAccount,
  PAYOUT_REFERENCE,
  parsePayoutTab,
  payoutActions,
  payoutTabSearch,
} from '@/features/payouts/lib/payouts'

const money = (amount: number) => ({ amount, currency: 'VND' })

describe('payout tab in the URL', () => {
  it('defaults to the pending queue and drops unknown values', () => {
    expect(parsePayoutTab(new URLSearchParams())).toBe('REQUESTED')
    expect(parsePayoutTab(new URLSearchParams('status=APPROVED'))).toBe('REQUESTED')
    expect(parsePayoutTab(new URLSearchParams('status=ALL'))).toBe('ALL')
    expect(parsePayoutTab(new URLSearchParams('status=PROCESSING'))).toBe('PROCESSING')
    expect(parsePayoutTab(new URLSearchParams('status=FAILED'))).toBe('FAILED')
    expect(parsePayoutTab(new URLSearchParams('status=paid'))).toBe('REQUESTED')
  })

  it('keeps plain /payouts canonical', () => {
    expect(payoutTabSearch('REQUESTED')).toBe('')
    expect(payoutTabSearch('REJECTED')).toBe('?status=REJECTED')
  })
})

describe('bank account display', () => {
  it('masks the number and shortens the bank', () => {
    expect(maskedAccount('6789')).toBe('••••••6789')
    expect(bankShort({ code: 'VCB', name: 'Vietcombank', last4: '6789', accountName: null })).toBe('VCB ••••6789')
  })
})

describe('isUnderfunded', () => {
  it('warns only for open requests above the current balance', () => {
    expect(isUnderfunded({ status: 'REQUESTED', amount: money(250000), balance: money(180000) })).toBe(true)
    expect(isUnderfunded({ status: 'REQUESTED', amount: money(100000), balance: money(156050) })).toBe(false)
    expect(isUnderfunded({ status: 'REQUESTED', amount: money(100000), balance: money(100000) })).toBe(false)
    expect(isUnderfunded({ status: 'APPROVED', amount: money(250000), balance: money(-70000) })).toBe(false)
  })
})

describe('payoutActions', () => {
  it('offers only the transitions of the status', () => {
    expect(payoutActions('REQUESTED')).toEqual(['reject', 'approve'])
    expect(payoutActions('APPROVED')).toEqual(['markFailed', 'approve'])
    expect(payoutActions('PROCESSING')).toEqual(['markFailed', 'markPaid'])
    expect(payoutActions('PAID')).toEqual([])
    expect(payoutActions('REJECTED')).toEqual([])
    expect(payoutActions('FAILED')).toEqual([])
  })
})

describe('PAYOUT_REFERENCE', () => {
  it('accepts 4–64 letters, digits and . _ / -', () => {
    expect(PAYOUT_REFERENCE.test('FT12')).toBe(true)
    expect(PAYOUT_REFERENCE.test('FT26331.0042/VCB_x-1')).toBe(true)
    expect(PAYOUT_REFERENCE.test('a'.repeat(64))).toBe(true)
    expect(PAYOUT_REFERENCE.test('FT1')).toBe(false)
    expect(PAYOUT_REFERENCE.test('a'.repeat(65))).toBe(false)
    expect(PAYOUT_REFERENCE.test('FT 123')).toBe(false)
    expect(PAYOUT_REFERENCE.test('MÃ123')).toBe(false)
  })
})

describe('describePayoutError', () => {
  it('keeps reason problems in the reject dialog', () => {
    const err = new ApiError(400, 'VALIDATION_FAILED', 'bad', { reason: 'LENGTH' })
    expect(describePayoutError(err, 'reject')).toEqual({ key: 'common:reason.length', field: true, stale: false })
    expect(describePayoutError(err, 'markFailed')).toEqual({ key: 'common:reason.length', field: true, stale: false })
  })

  it('keeps a bad reference in the mark-paid dialog', () => {
    const err = new ApiError(400, 'VALIDATION_FAILED', 'bad', { field: 'reference', reason: 'FORMAT' })
    expect(describePayoutError(err, 'markPaid')).toEqual({ key: 'payouts:markPaid.invalid', field: true, stale: false })
  })

  it('reloads when the status changed meanwhile', () => {
    const err = new ApiError(409, 'INVALID_STATE', 'x', { reason: 'PAYOUT_STATE' })
    expect(describePayoutError(err, 'markPaid')).toEqual({ key: 'payouts:errors.stateChanged', field: false, stale: true })
  })

  it('says the payout stayed approved when the provider is down', () => {
    const err = new ApiError(503, 'PROVIDER_UNAVAILABLE', 'x')
    expect(describePayoutError(err, 'approve')).toEqual({ key: 'payouts:errors.providerUnavailable', field: false, stale: true })
  })

  it('reloads when another admin decided first or the request is gone', () => {
    expect(describePayoutError(new ApiError(409, 'INVALID_STATE', 'x'), 'approve')).toEqual({
      key: 'payouts:errors.alreadyProcessed',
      field: false,
      stale: true,
    })
    expect(describePayoutError(new ApiError(404, 'NOT_FOUND', 'x'), 'reject')).toMatchObject({ key: 'payouts:errors.notFound', stale: true })
  })

  it('names a failed decryption and falls back to the generic messages', () => {
    expect(describePayoutError(new ApiError(500, 'INTERNAL_ERROR', 'x'), 'bankAccount').key).toBe('payouts:bank.decryptError')
    expect(describePayoutError(new ApiError(500, 'INTERNAL_ERROR', 'x'), 'approve').key).toBe('common:errors.INTERNAL_ERROR')
    expect(describePayoutError(new ApiError(403, 'FORBIDDEN', 'x'), 'approve').key).toBe('common:errors.FORBIDDEN')
    expect(describePayoutError(new Error('boom'), 'approve').key).toBe('common:errors.fallback')
  })
})
