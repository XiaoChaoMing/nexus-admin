import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeAll, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { Sidebar } from '@/app/shell/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { OrderDetailPanel } from '@/features/payment-review/components/order-detail'
import { OrderStatusBadge } from '@/features/payment-review/components/order-status-badge'
import { PaymentReviewPage } from '@/features/payment-review/components/payment-review-page'
import { reviewKeys } from '@/features/payment-review/hooks/use-review-orders'
import type { AdminOrder } from '@/features/payment-review/types'
import { PayoutDetailPanel } from '@/features/payouts/components/payout-detail'
import { PayoutStatusBadge } from '@/features/payouts/components/payout-status-badge'
import { PayoutsPage } from '@/features/payouts/components/payouts-page'
import { payoutKeys } from '@/features/payouts/hooks/use-payouts'
import type { AdminPayout } from '@/features/payouts/types'
import { reportKeys } from '@/features/reports/hooks/use-reports'
import { UserHandle } from '@/features/users/components/user-handle'
import { userKeys } from '@/features/users/hooks/use-users'

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

const money = (amount: number) => ({ amount, currency: 'VND' })
const plain = (html: string) => html.replace(/ | /g, ' ')

function payout(overrides: Partial<AdminPayout> = {}): AdminPayout {
  return {
    id: 'p1',
    code: 'PO-0001',
    amount: money(100000),
    bank: { code: 'VCB', name: 'Vietcombank', last4: '6789', accountName: 'NGUYEN VAN AN' },
    status: 'REQUESTED',
    rejectReason: null,
    provider: null,
    providerRef: null,
    failureReason: null,
    createdAt: '2026-10-16T13:30:00Z',
    reviewedAt: null,
    paidAt: null,
    settledAt: null,
    channel: { id: 'c1', handle: 'kaelen', displayName: 'Kaelen', avatarUrl: null, ownerId: 'u-owner' },
    balance: money(156050),
    available: money(56050),
    reviewedBy: null,
    settledBy: null,
    ...overrides,
  }
}

const user = (id: string, username: string) => ({
  id,
  username,
  displayName: username,
  email: `${username}@example.com`,
  emailVerified: true,
  globalRole: 'USER' as const,
  status: 'ACTIVE' as const,
  lockedUntil: null,
  lockKind: null,
  lockReason: null,
  channelId: null,
  createdAt: '2026-01-01T00:00:00Z',
})

/** Renders with a cache seeded like after the first fetch (SSR never runs the query functions). */
function render(ui: ReactNode, seed: (client: QueryClient) => void, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData([...userKeys.all, 'ref', 'u-owner'], user('u-owner', 'kaelen'))
  client.setQueryData([...userKeys.all, 'ref', 'u-admin'], user('u-admin', 'admin_minh'))
  client.setQueryData([...userKeys.all, 'ref', 'u-an'], user('u-an', 'an'))
  seed(client)

  return plain(
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    ),
  )
}

describe('status badges', () => {
  it('always carry text', () => {
    expect(renderToStaticMarkup(<PayoutStatusBadge status="REQUESTED" />)).toMatch(/data-status="REQUESTED"[^>]*>Chờ duyệt</)
    expect(renderToStaticMarkup(<PayoutStatusBadge status="APPROVED" />)).toContain('Đang chi trả')
    expect(renderToStaticMarkup(<PayoutStatusBadge status="PROCESSING" />)).toContain('Đang chi trả')
    expect(renderToStaticMarkup(<PayoutStatusBadge status="PAID" />)).toContain('Đã chi trả')
    expect(renderToStaticMarkup(<PayoutStatusBadge status="FAILED" />)).toContain('Thất bại')
    expect(renderToStaticMarkup(<OrderStatusBadge status="VOIDED" />)).toContain('Giao dịch bị hủy')
  })
})

describe('UserHandle', () => {
  it('stays phrasing content while loading, so it can sit inside <p>', () => {
    const html = render(<p><UserHandle id="u-unknown" /></p>, () => {})

    expect(html).toMatch(/^<p><span aria-hidden="true" class="[^"]*animate-pulse/)
    expect(html).not.toContain('<div')
  })
})

describe('PayoutDetailPanel', () => {
  it('shows the amounts, masked account and both decisions for an open request', () => {
    const html = render(<PayoutDetailPanel id="p1" onClose={() => {}} />, (c) => c.setQueryData(payoutKeys.detail('p1'), payout()))

    expect(html).toContain('Yêu cầu lúc')
    expect(html).toContain('@kaelen')
    expect(html).toContain('100.000 ₫')
    expect(html).toContain('Khả dụng sau khi duyệt')
    expect(html).toContain('56.050 ₫')
    expect(html).toContain('VCB · Vietcombank')
    expect(html).toContain('••••••6789')
    expect(html).toContain('Hiện đầy đủ')
    expect(html).toContain('>Duyệt<')
    expect(html).toContain('>Từ chối<')
    expect(html).not.toContain('>Đã chi<')
    expect(html).not.toContain('Đánh dấu thất bại')
    expect(html).not.toContain('payout-decision')
    expect(html).not.toContain('underfunded-banner')
  })

  it('warns when the balance dropped under the amount', () => {
    const html = render(<PayoutDetailPanel id="p1" onClose={() => {}} />, (c) =>
      c.setQueryData(payoutKeys.detail('p1'), payout({ amount: money(250000), balance: money(180000), available: money(-70000) })),
    )
    expect(html).toContain('data-testid="underfunded-banner"')
    expect(html).toContain('Số dư hiện tại thấp hơn số tiền yêu cầu')
    expect(html).toMatch(/-70\.000 ₫/)
  })

  const show = (overrides: Partial<AdminPayout>) =>
    render(<PayoutDetailPanel id="p1" onClose={() => {}} />, (c) => c.setQueryData(payoutKeys.detail('p1'), payout(overrides)))
  const reviewed = { reviewedBy: { id: 'u-admin' }, reviewedAt: '2026-10-16T14:05:00Z' }

  it('offers mark paid and mark failed while processing', () => {
    const html = show({ ...reviewed, status: 'PROCESSING', provider: 'MANUAL' })
    expect(html).toMatch(/data-testid="payout-decision".*Đã duyệt bởi.*@admin_minh/s)
    expect(html).toContain('Kênh chi trả')
    expect(html).toContain('Thủ công')
    expect(html).toContain('>Đã chi<')
    expect(html).toContain('>Đánh dấu thất bại<')
    expect(html).not.toContain('>Duyệt<')
    expect(html).not.toContain('>Từ chối<')
  })

  it('offers a retry when the provider call failed', () => {
    const html = show({ ...reviewed, status: 'APPROVED' })
    expect(html).toContain('data-testid="provider-retry-banner"')
    expect(html).toContain('>Duyệt lại<')
    expect(html).toContain('>Đánh dấu thất bại<')
    expect(html).not.toContain('>Đã chi<')
  })

  it('shows who settled it, the reference and no buttons once over', () => {
    const paid = show({
      ...reviewed,
      status: 'PAID',
      provider: 'MANUAL',
      providerRef: 'FT123',
      paidAt: '2026-10-16T15:00:00Z',
      settledAt: '2026-10-16T15:00:00Z',
      settledBy: { id: 'u-admin' },
    })
    expect(paid).toMatch(/data-testid="payout-decision".*Đã chi trả bởi.*@admin_minh/s)
    expect(paid).toMatch(/data-testid="payout-reference"[^>]*>FT123</)
    expect(paid).toContain('Chi lúc')
    expect(paid).toContain('>Khả dụng<')
    expect(paid).not.toMatch(/>(Duyệt|Duyệt lại|Đã chi|Đánh dấu thất bại|Từ chối)</)

    const failed = show({
      ...reviewed,
      status: 'FAILED',
      provider: 'MANUAL',
      failureReason: 'Tài khoản nhận bị khóa.',
      settledAt: '2026-10-16T15:00:00Z',
      settledBy: { id: 'u-admin' },
    })
    expect(failed).toContain('Thất bại — đánh dấu bởi')
    expect(failed).toContain('Lý do: Tài khoản nhận bị khóa.')
    expect(failed).not.toContain('>Đã chi<')

    const rejected = show({ ...reviewed, status: 'REJECTED', rejectReason: 'Tên chủ tài khoản không khớp.' })
    expect(rejected).toContain('Bị từ chối bởi')
    expect(rejected).toContain('Lý do: Tên chủ tài khoản không khớp.')
    expect(rejected).not.toContain('Kênh chi trả')
  })
})

describe('PayoutsPage', () => {
  it('lists the queue with the pending count, the red balance and the reviewer column', () => {
    const html = render(
      <Routes>
        <Route path="/payouts" element={<PayoutsPage />} />
      </Routes>,
      (c) => {
        c.setQueryData(payoutKeys.list('REQUESTED'), {
          pages: [{ items: [payout(), payout({ id: 'p2', amount: money(250000), balance: money(180000) })], nextCursor: null }],
          pageParams: [null],
        })
        c.setQueryData(payoutKeys.pendingCount(), { requested: 2 })
      },
      '/payouts',
    )

    expect(html).toContain('Yêu cầu rút tiền')
    expect(html).toContain('Chờ duyệt (2)')
    expect(html).toMatch(/Chờ duyệt \(2\).*Đang chi trả.*Đã chi trả.*Bị từ chối.*Thất bại.*Tất cả/s)
    expect(html).not.toContain('Đã duyệt')
    expect(html).toContain('VCB ••••6789')
    expect(html).toContain('Số dư hiện tại')
    expect(html).toMatch(/text-destructive-text[^>]*>180\.000 ₫/)
    expect(html).toContain('aria-label="Kaelen, 100.000 ₫, Chờ duyệt"')
    expect(html).toContain('Đã hiện tất cả.')
    // No row selected: the table takes the whole width, no empty panel beside it.
    expect(html).not.toContain('xl:grid-cols-')
  })
})

describe('OrderDetailPanel', () => {
  const base: AdminOrder = {
    id: 'o1',
    invoiceNumber: 'NXL4R7T2W9K3P',
    orderType: 'SUBSCRIPTION',
    channelId: 'c1',
    channel: { id: 'c1', handle: 'kaelen', displayName: 'Kaelen', avatarUrl: null },
    tier: { id: 't2', level: 2, name: 'Tier 2', price: money(119000), active: true },
    kind: 'NEW',
    amount: money(119000),
    paymentMethod: 'BANK_TRANSFER',
    status: 'PAID',
    failureReason: null,
    needsReview: true,
    periodDays: 30,
    expiresAt: '2026-10-16T14:10:12Z',
    createdAt: '2026-10-16T13:40:12Z',
    paidAt: '2026-10-16T13:41:03Z',
    updatedAt: '2026-10-16T13:41:03Z',
    userId: 'u-an',
    subscriptionId: null,
    pspRef: null,
  }

  it('is read-only and explains the late payment for another tier', () => {
    const html = render(<OrderDetailPanel invoice="NXL4R7T2W9K3P" onClose={() => {}} />, (c) => c.setQueryData(reviewKeys.invoice('NXL4R7T2W9K3P'), base))
    expect(html).toContain('Mua mới')
    expect(html).toContain('VietQR chuyển khoản')
    expect(html).toContain('@an')
    expect(html).toContain('Xem người dùng')
    expect(html).toContain('được trả muộn cho tier khác')
    expect(html).toContain('Chỉ đọc — không có hành động trong hệ thống.')
    expect(html).not.toContain('Lý do thất bại')
  })

  it('shows the failure reason of an amount mismatch, and a missing order', () => {
    const failed = render(<OrderDetailPanel invoice="NXL2" onClose={() => {}} />, (c) =>
      c.setQueryData(reviewKeys.invoice('NXL2'), { ...base, status: 'FAILED', failureReason: 'AMOUNT_MISMATCH', needsReview: false, paidAt: null }),
    )
    expect(failed).toContain('Số tiền không khớp')
    expect(failed).toContain('Cổng thanh toán báo số tiền khác với đơn')

    const missing = render(<OrderDetailPanel invoice="NXL3" onClose={() => {}} />, (c) => c.setQueryData(reviewKeys.invoice('NXL3'), null))
    expect(missing).toContain('Không tìm thấy đơn này')
  })

  const topup: AdminOrder = { ...base, invoiceNumber: 'NXLTOPUP1', orderType: 'TOPUP', channelId: null, channel: null, tier: null, kind: null }

  it('shows a wallet top-up without channel, tier or kind', () => {
    const html = render(<OrderDetailPanel invoice="NXLTOPUP1" onClose={() => {}} />, (c) => c.setQueryData(reviewKeys.invoice('NXLTOPUP1'), topup))
    expect(html).toMatch(/data-order-type="TOPUP"[^>]*>Nạp ví</)
    expect(html).not.toContain('Mua mới')
    expect(html).not.toContain('>Tier<')
    expect(html).not.toContain('/channels/')
    expect(html).toContain('119.000 ₫')

    const sub = render(<OrderDetailPanel invoice="NXL4R7T2W9K3P" onClose={() => {}} />, (c) => c.setQueryData(reviewKeys.invoice('NXL4R7T2W9K3P'), base))
    expect(sub).toMatch(/data-order-type="SUBSCRIPTION"[^>]*>Subscription</)
  })

  it('lists a top-up next to a subscription order in the review table', () => {
    const html = render(
      <Routes>
        <Route path="/payments/review" element={<PaymentReviewPage />} />
      </Routes>,
      (c) =>
        c.setQueryData(reviewKeys.list({ status: 'ALL', q: '' }), {
          pages: [{ items: [base, { ...topup, id: 'o2' }], next: undefined }],
          pageParams: [[null, null]],
        }),
      '/payments/review',
    )
    expect(html).toContain('Loại đơn')
    expect(html).toMatch(/>Nạp ví<.*?<td[^>]*>—<\/td><td[^>]*>—<\/td>/s)
    expect(html).toContain('Tier 2')
  })
})

describe('Sidebar', () => {
  it('adds the THANH TOÁN group with the pending payout badge', () => {
    const html = render(<Sidebar />, (c) => {
      c.setQueryData(reportKeys.openCount(), { open: 0, inReview: 0 })
      c.setQueryData(payoutKeys.pendingCount(), { requested: 3 })
    })
    expect(html).toMatch(/<h2[^>]*>Thanh toán<\/h2>.*href="\/payouts".*href="\/payments\/review".*href="\/gift-items"[^>]*>.*Vật phẩm/s)
    expect(html).toContain('aria-label="Rút tiền (3 yêu cầu chờ duyệt)"')
    expect(html).toMatch(/data-testid="pending-payouts-badge"[^>]*>3</)
    expect(html).not.toContain('open-reports-badge')
  })
})
