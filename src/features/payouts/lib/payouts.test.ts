import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api-error'
import { bankShort, describePayoutError, isUnderfunded, maskedAccount, parsePayoutTab, payoutTabSearch } from '@/features/payouts/lib/payouts'

const money = (amount: number) => ({ amount, currency: 'VND' })

describe('payout tab in the URL', () => {
  it('defaults to the pending queue and drops unknown values', () => {
    expect(parsePayoutTab(new URLSearchParams())).toBe('REQUESTED')
    expect(parsePayoutTab(new URLSearchParams('status=APPROVED'))).toBe('APPROVED')
    expect(parsePayoutTab(new URLSearchParams('status=ALL'))).toBe('ALL')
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

describe('describePayoutError', () => {
  it('keeps reason problems in the reject dialog', () => {
    const err = new ApiError(400, 'VALIDATION_FAILED', 'bad', { reason: 'LENGTH' })
    expect(describePayoutError(err, 'reject')).toEqual({ key: 'common:reason.length', field: true, stale: false })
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
