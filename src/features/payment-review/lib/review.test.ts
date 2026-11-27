import { describe, expect, it, vi } from 'vitest'
import type { OrderQuery } from '@/features/payment-review/api/orders-api'
import {
  fetchReviewPage,
  findOrder,
  isInvoicePrefix,
  parseReviewFilters,
  receivedAt,
  reviewFiltersSearch,
  reviewNote,
  reviewStreams,
} from '@/features/payment-review/lib/review'
import type { AdminOrder, OrderPage } from '@/features/payment-review/types'
import { ApiError } from '@/lib/api-error'

function order(id: string, overrides: Partial<AdminOrder> = {}): AdminOrder {
  return {
    id,
    invoiceNumber: `NXL${id.toUpperCase()}`,
    orderType: 'SUBSCRIPTION',
    channelId: 'c1',
    channel: { id: 'c1', handle: 'kaelen', displayName: 'Kaelen', avatarUrl: null },
    tier: { id: 't2', level: 2, name: 'Tier 2', price: { amount: 119000, currency: 'VND' }, active: true },
    kind: 'NEW',
    amount: { amount: 119000, currency: 'VND' },
    paymentMethod: 'BANK_TRANSFER',
    status: 'PAID',
    failureReason: null,
    needsReview: true,
    periodDays: 30,
    expiresAt: '2026-10-16T14:10:00Z',
    createdAt: '2026-10-16T13:40:12Z',
    paidAt: '2026-10-16T13:41:03Z',
    updatedAt: '2026-10-16T13:41:03Z',
    userId: 'u-an',
    subscriptionId: null,
    pspRef: 'txn-1',
    ...overrides,
  }
}

const mismatch = (id: string, createdAt: string) =>
  order(id, { status: 'FAILED', failureReason: 'AMOUNT_MISMATCH', needsReview: false, paidAt: null, createdAt, updatedAt: createdAt })
const declined = (id: string) => order(id, { status: 'FAILED', failureReason: 'DECLINED', needsReview: false, paidAt: null })

describe('review filters in the URL', () => {
  it('parses status and an upper-cased invoice prefix, dropping invalid values', () => {
    expect(parseReviewFilters(new URLSearchParams())).toEqual({ status: 'ALL', q: '' })
    expect(parseReviewFilters(new URLSearchParams('status=FAILED&q=nxl4r'))).toEqual({ status: 'FAILED', q: 'NXL4R' })
    expect(parseReviewFilters(new URLSearchParams('status=VOIDED&q=NXL-1'))).toEqual({ status: 'ALL', q: '' })
  })

  it('round-trips and omits defaults', () => {
    expect(reviewFiltersSearch({ status: 'ALL', q: '' })).toBe('')
    expect(reviewFiltersSearch({ status: 'PAID', q: 'NXL4' })).toBe('?status=PAID&q=NXL4')
  })

  it('accepts only what billing accepts as q', () => {
    expect(isInvoicePrefix('NXL7Q2K9M4X1C')).toBe(true)
    expect(isInvoicePrefix('NXL 7')).toBe(false)
    expect(isInvoicePrefix('x'.repeat(33))).toBe(false)
  })
})

describe('why an order is listed', () => {
  it('tells late money for another tier from an amount mismatch', () => {
    expect(reviewNote(order('a'))).toBe('lateTier')
    expect(reviewNote(mismatch('b', '2026-10-14T15:08:31Z'))).toBe('amountMismatch')
    expect(reviewNote(declined('c'))).toBeNull()
  })

  it('uses the time billing recorded the mismatch as the payment time', () => {
    expect(receivedAt(order('a'))).toBe('2026-10-16T13:41:03Z')
    expect(receivedAt(mismatch('b', '2026-10-14T15:08:31Z'))).toBe('2026-10-14T15:08:31Z')
    expect(receivedAt(declined('c'))).toBeNull()
  })
})

describe('reviewStreams', () => {
  it('reads needs-review orders and amount mismatches filtered by billing', () => {
    expect(reviewStreams('ALL')).toEqual([
      { needsReview: true, statuses: undefined, limit: 20 },
      { statuses: ['FAILED'], failureReasons: ['AMOUNT_MISMATCH'], limit: 20 },
    ])
    expect(reviewStreams('PAID')).toEqual([{ needsReview: true, statuses: ['PAID'], limit: 20 }])
    expect(reviewStreams('FAILED')).toEqual([{ statuses: ['FAILED'], failureReasons: ['AMOUNT_MISMATCH'], limit: 20 }])
  })
})

describe('fetchReviewPage', () => {
  const page = (items: AdminOrder[], nextCursor: string | null = null): OrderPage => ({ items, nextCursor })

  it('merges both streams newest first and stops when both are exhausted', async () => {
    const fetchPage = vi.fn(async (q: OrderQuery) =>
      q.needsReview ? page([order('late', { createdAt: '2026-10-16T13:40:12Z' })]) : page([mismatch('mm', '2026-10-17T08:00:00Z')]),
    )
    const result = await fetchReviewPage(reviewStreams('ALL'), [null, null], 'NXL', fetchPage)

    expect(result.items.map((o) => o.id)).toEqual(['mm', 'late'])
    expect(result.next).toBeUndefined()
    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ q: 'NXL', cursor: null }))
    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ failureReasons: ['AMOUNT_MISMATCH'] }))
  })

  it('keeps each stream cursor', async () => {
    const fetchPage = vi.fn(async (q: OrderQuery) =>
      q.needsReview ? page([order('late')], 'late-2') : page([mismatch('mm', '2026-10-10T00:00:00Z')], 'f-2'),
    )
    const result = await fetchReviewPage(reviewStreams('ALL'), [null, null], '', fetchPage)

    expect(result.items.map((o) => o.id)).toEqual(['late', 'mm'])
    expect(result.next).toEqual(['late-2', 'f-2'])
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  it('does not ask an exhausted stream again and de-duplicates', async () => {
    const fetchPage = vi.fn(async () => page([order('x'), order('x')]))
    const result = await fetchReviewPage(reviewStreams('ALL'), ['c', false], '', fetchPage)

    expect(fetchPage).toHaveBeenCalledTimes(1)
    expect(result.items).toHaveLength(1)
    expect(result.next).toBeUndefined()
  })
})

describe('findOrder', () => {
  it('reads the order endpoint', async () => {
    const api = { get: vi.fn(async () => order('a')), list: vi.fn() }

    await expect(findOrder('NXLA', api)).resolves.toMatchObject({ id: 'a' })
    expect(api.list).not.toHaveBeenCalled()
  })

  it('falls back to the list on 404 and matches the whole invoice number', async () => {
    const api = {
      get: vi.fn(async () => Promise.reject(new ApiError(404, 'NOT_FOUND', 'not found'))),
      list: vi.fn(async () => ({ items: [order('ab'), order('a')], nextCursor: null })),
    }

    await expect(findOrder('nxla', api)).resolves.toMatchObject({ id: 'a' })
    expect(api.list).toHaveBeenCalledWith({ q: 'nxla', limit: 5 }, undefined)
  })

  it('rethrows other errors', async () => {
    const api = { get: vi.fn(async () => Promise.reject(new ApiError(503, 'SERVICE_UNAVAILABLE', 'down'))), list: vi.fn() }

    await expect(findOrder('NXLA', api)).rejects.toMatchObject({ status: 503 })
  })
})
