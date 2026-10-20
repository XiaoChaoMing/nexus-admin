import { randomUUID } from 'node:crypto'
import { expect, request as playwrightRequest, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test'

/**
 * GĐ6 admin journey (Working Plan GĐ6 WP8 / WP12) on the real stack through the Vite proxy: identity, channel,
 * billing (provider `fake`, `NXL_ENV=dev`) and safety behind the Nginx edge, Mailpit for the verification e-mail and
 * the dev seed admin. Money reaches the channel through the fake payment page (`/dev/fake-psp`, billing :8098 directly,
 * as in the backend smoke scripts); every account, order and payout is created here.
 *
 * One browser page is shared by the serial tests and moved around with in-app navigation (the edge allows only
 * 10 `/v1/auth/*` requests a minute per IP).
 */

const BASE_URL = 'http://localhost:5174'
const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025'
const BILLING = process.env.E2E_BILLING_URL ?? 'http://localhost:8098'
/** `BILLING_SEPAY_IPN_SECRET` of the dev stack; used only to send an IPN with a wrong amount. */
const IPN_SECRET = process.env.E2E_SEPAY_IPN_SECRET ?? 'dev-ipn-secret'
const ADMIN = { login: 'admin@nexuslive.dev', password: process.env.E2E_SEED_PASSWORD ?? 'nexuslive123' }
const PASSWORD = 'passw0rdx'
const REASON = 'E2E kiểm thử: tên chủ tài khoản không khớp'
const ACCOUNT = { bankCode: 'VCB', accountNumber: '0123456789', accountName: 'NGUYEN VAN AN' }

type Account = { id: string; username: string; email: string; token: string }
type Channel = { id: string; handle: string; displayName: string }
type Tier = { id: string; level: number; price: { amount: number } }
type Order = { id: string; invoiceNumber: string; status: string; failureReason: string | null; needsReview: boolean }
type Checkout = { actionUrl: string; fields: { name: string; value: string }[] }

test.describe.configure({ mode: 'serial', timeout: 240_000 })

let api: APIRequestContext
let page: Page
let admin: { token: string; username: string }
let creator: Account & { channel: Channel }
let tiers: Tier[]

/** POST to /v1/auth/* waiting out the edge limit (429 + Retry-After) instead of failing the run. */
async function authPost(path: string, data: unknown): Promise<APIResponse> {
  for (let attempt = 0; ; attempt++) {
    const res = await api.post(path, { data })
    if (res.status() !== 429 || attempt === 3) return res
    const wait = Number(res.headers()['retry-after'] ?? '20')
    await new Promise((r) => setTimeout(r, Math.min(65, Math.max(1, wait)) * 1000))
  }
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** "100.000 ₫" as the page writes it (Intl puts a no-break space before ₫). */
const vnd = (amount: number) => `${escape(amount.toLocaleString('de-DE'))}\\s₫`

async function register(prefix: string): Promise<Account> {
  const username = `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(0, 24)
  const email = `${username}@example.com`
  const res = await authPost('/v1/auth/register', { username, displayName: username, email, password: PASSWORD, acceptTerms: true })
  expect(res.status(), await res.text()).toBe(201)
  const { data } = await res.json()

  return { id: data.user.id as string, username, email, token: data.accessToken as string }
}

async function verifyEmail(account: Account) {
  const mailpit = await playwrightRequest.newContext({ baseURL: MAILPIT })
  let token = ''
  await expect
    .poll(
      async () => {
        const search = await mailpit.get(`/api/v1/search?query=${encodeURIComponent(`to:${account.email}`)}`)
        if (!search.ok()) return ''
        const { messages } = (await search.json()) as { messages?: { ID: string }[] }
        if (!messages?.length) return ''
        const message = await mailpit.get(`/api/v1/message/${messages[0].ID}`)
        const { Text, HTML } = (await message.json()) as { Text?: string; HTML?: string }
        token = /verify-email\?token=([A-Za-z0-9_\-.%]+)/.exec(`${Text ?? ''} ${HTML ?? ''}`)?.[1] ?? ''
        return token
      },
      { timeout: 30_000, message: `verification e-mail for ${account.email}` },
    )
    .not.toBe('')
  await mailpit.dispose()

  const res = await authPost('/v1/auth/verify-email', { token: decodeURIComponent(token) })
  expect(res.status(), await res.text()).toBe(200)
}

/** A fresh Creator: verified e-mail, application approved by the seed admin, channel created by channel-svc. */
async function creatorWithChannel(prefix: string): Promise<Account & { channel: Channel }> {
  const account = await register(prefix)
  await verifyEmail(account)

  const apply = await api.post('/v1/creator-applications', {
    headers: bearer(account.token),
    data: { legalName: `E2E ${account.username}`, birthDate: '2000-01-31', note: 'Playwright GĐ6', acceptCreatorTerms: true },
  })
  expect(apply.status(), await apply.text()).toBe(201)
  const approve = await api.post(`/v1/admin/creator-applications/${(await apply.json()).data.id}/approve`, { headers: bearer(admin.token) })
  expect(approve.status(), await approve.text()).toBe(200)

  let channel: Channel | undefined
  await expect(async () => {
    const res = await api.get('/v1/studio/channel', { headers: bearer(account.token) })
    expect(res.status()).toBe(200)
    channel = (await res.json()).data as Channel
  }).toPass({ timeout: 20_000 })

  return { ...account, channel: channel! }
}

async function createOrder(buyer: Account, tier: Tier): Promise<{ order: Order; checkout: Checkout }> {
  const res = await api.post('/v1/checkout/orders', {
    headers: { ...bearer(buyer.token), 'Idempotency-Key': randomUUID() },
    data: { tierId: tier.id, paymentMethod: 'BANK_TRANSFER' },
  })
  expect(res.status(), await res.text()).toBe(201)

  return (await res.json()).data
}

/** Like the browser: post the signed form to the fake payment page, then press "Trả tiền" (IPN → PAID → 303). */
async function payOnFakePsp(checkout: Checkout, invoice: string) {
  const form = await api.post(checkout.actionUrl, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: new URLSearchParams(checkout.fields.map((f) => [f.name, f.value])).toString(),
  })
  expect(form.status(), await form.text()).toBe(200)
  await payAgain(invoice)
}

/** "Trả tiền" for an invoice whose order may already be over (money arriving late, TSD GĐ6 S5). */
async function payAgain(invoice: string) {
  const pay = await api.post(`${BILLING}/dev/fake-psp/${invoice}/pay`, { maxRedirects: 0 })
  expect(pay.status(), await pay.text()).toBe(303)
}

async function orderOf(buyer: Account, id: string): Promise<Order> {
  const res = await api.get(`/v1/checkout/orders/${id}`, { headers: bearer(buyer.token) })
  expect(res.status(), await res.text()).toBe(200)
  return (await res.json()).data.order as Order
}

async function balance(): Promise<number> {
  const res = await api.get('/v1/studio/monetization/summary?range=7d&tz=Asia/Ho_Chi_Minh', { headers: bearer(creator.token) })
  expect(res.status(), await res.text()).toBe(200)
  return (await res.json()).data.balance.amount as number
}

async function requestPayout(amount: number): Promise<string> {
  const res = await api.post('/v1/studio/monetization/payouts', {
    headers: { ...bearer(creator.token), 'Idempotency-Key': randomUUID() },
    data: { amount, ...ACCOUNT },
  })
  expect(res.status(), await res.text()).toBe(201)
  return (await res.json()).data.id as string
}

/** What the Creator sees in Studio → Thu nhập → Rút tiền. */
async function studioPayout(id: string) {
  const res = await api.get('/v1/studio/monetization/payouts', { headers: bearer(creator.token) })
  expect(res.status()).toBe(200)
  const items = (await res.json()).data.items as { id: string; status: string; rejectReason: string | null }[]
  return items.find((p) => p.id === id)
}

/** Client-side navigation (react-router listens to popstate): no reload, so no extra refresh call. */
async function goInApp(path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

/** Opens the queue row of a request, paging with "Tải thêm" (oldest first) and waiting for the 30 s refresh. */
async function openPayoutRow(name: RegExp) {
  const row = page.getByRole('row', { name })
  const loadMore = page.getByRole('button', { name: 'Tải thêm' })
  await expect(async () => {
    for (let i = 0; i < 20 && !(await row.isVisible()); i++) {
      if (!(await loadMore.isVisible())) break
      await loadMore.click()
      await expect(loadMore.or(page.getByText('Đã hiện tất cả.'))).toBeVisible()
    }
    await expect(row).toBeVisible({ timeout: 1_000 })
  }).toPass({ timeout: 45_000 })
  await row.click()
}

async function expectAuditRow(resourceId: string, action: string) {
  await goInApp(`/audit-log?resourceId=${resourceId}`)
  await expect(page.getByTestId('audit-table').getByRole('row', { name: new RegExp(`^${action} bởi @${admin.username}$`) }).first()).toBeVisible({
    timeout: 20_000,
  })
}

test.beforeAll(async ({ browser }) => {
  api = await playwrightRequest.newContext({ baseURL: BASE_URL })
  const login = await authPost('/v1/auth/login', { login: ADMIN.login, password: ADMIN.password })
  expect(login.status(), await login.text()).toBe(200)
  const token = (await login.json()).data.accessToken as string
  const me = await api.get('/v1/me', { headers: bearer(token) })
  admin = { token, username: (await me.json()).data.user.username as string }

  // Creator with a balance: one Tier 3 subscription (299.000 ₫ − 5% = 284.050 ₫) paid on the fake PSP.
  creator = await creatorWithChannel('e2epay')
  await expect(async () => {
    const res = await api.get(`/v1/channels/${creator.channel.id}/subscription-tiers`)
    expect(res.status()).toBe(200)
    tiers = (await res.json()).data.items as Tier[]
    expect(tiers).toHaveLength(3)
  }).toPass({ timeout: 20_000 })
  const before = await balance()
  const viewer = await register('e2esub')
  const { order, checkout } = await createOrder(viewer, tiers.find((t) => t.level === 3)!)
  await payOnFakePsp(checkout, order.invoiceNumber)
  await expect.poll(balance, { timeout: 15_000 }).toBe(before + 284_050)

  page = await browser.newPage({ locale: 'vi-VN', viewport: { width: 1440, height: 900 } })
  await page.goto('/login')
  await page.getByLabel('Email hoặc tên người dùng').fill(ADMIN.login)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(ADMIN.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(/\/creator-applications$/)
})

test.afterAll(async () => {
  await page?.close()
  await api?.dispose()
})

test('a payout request is rejected with a reason after viewing the audited account number', async () => {
  const payoutId = await requestPayout(100_000)
  const name = creator.channel.displayName

  const nav = page.getByRole('navigation', { name: 'Điều hướng quản trị' })
  await expect(nav.getByTestId('pending-payouts-badge')).toBeVisible({ timeout: 35_000 })
  await nav.getByRole('link', { name: /^Rút tiền/ }).click()
  await expect(page.getByRole('heading', { name: 'Yêu cầu rút tiền' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Chờ duyệt/ })).toHaveAttribute('aria-selected', 'true')

  await openPayoutRow(new RegExp(`^${escape(name)}, ${vnd(100_000)}, Chờ duyệt$`))
  await expect(page).toHaveURL(new RegExp(`/payouts/${payoutId}$`))
  const detail = page.getByTestId('payout-detail')
  // The handle may equal the owner's username (also shown as a link), so take the channel line.
  await expect(detail.getByText(`@${creator.channel.handle}`).first()).toBeVisible()
  await expect(detail.getByRole('link', { name: `@${creator.username}` })).toBeVisible()
  await expect(detail.getByText('••••••6789')).toBeVisible()

  // Full account number: confirmation, then billing decrypts it and audits the view.
  await detail.getByRole('button', { name: 'Hiện đầy đủ' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hiện số tài khoản' }).click()
  await expect(detail.getByTestId('account-number')).toHaveText(ACCOUNT.accountNumber)
  await expect(detail.getByText('Lần xem này đã được ghi vào nhật ký.')).toBeVisible()

  await detail.getByRole('button', { name: 'Từ chối', exact: true }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('heading', { name: new RegExp(`^Từ chối yêu cầu rút ${vnd(100_000)} của ${escape(name)}\\?$`) })).toBeVisible()
  await dialog.getByLabel('Lý do').fill(REASON)
  await dialog.getByRole('button', { name: 'Từ chối', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Đã từ chối yêu cầu rút tiền')).toBeVisible()
  await expect(detail.getByTestId('payout-decision')).toContainText(`Bị từ chối bởi @${admin.username}`)
  await expect(detail.getByTestId('payout-decision')).toContainText(REASON)
  await expect(detail.getByRole('button', { name: 'Duyệt — đã chi trả' })).toHaveCount(0)

  // Studio shows the rejection and its reason; the amount is available again.
  expect(await studioPayout(payoutId)).toMatchObject({ status: 'REJECTED', rejectReason: REASON })

  await expectAuditRow(payoutId, 'Xem số tài khoản')
  await expectAuditRow(payoutId, 'Từ chối rút tiền')
})

test('a payout request is approved as paid out by hand and leaves the channel balance', async () => {
  const before = await balance()
  const payoutId = await requestPayout(150_000)
  const name = creator.channel.displayName

  await goInApp('/payouts')
  await openPayoutRow(new RegExp(`^${escape(name)}, ${vnd(150_000)}, Chờ duyệt$`))
  const detail = page.getByTestId('payout-detail')
  await expect(page).toHaveURL(new RegExp(`/payouts/${payoutId}$`))

  await detail.getByRole('button', { name: 'Duyệt — đã chi trả' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByText(/Hãy chắc chắn bạn đã \(hoặc sẽ\) chuyển khoản thủ công tới VCB ••••6789/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Duyệt', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Đã duyệt yêu cầu rút tiền')).toBeVisible()
  await expect(detail.getByTestId('payout-decision')).toContainText(`Đã chi trả bởi @${admin.username}`)

  expect(await studioPayout(payoutId)).toMatchObject({ status: 'APPROVED' })
  expect(await balance()).toBe(before - 150_000)

  await page.getByRole('tab', { name: 'Đã chi trả' }).click()
  await expect(page).toHaveURL(/\/payouts\?status=APPROVED$/)
  await expect(page.getByRole('row', { name: new RegExp(`^${escape(name)}, ${vnd(150_000)}, Đã chi trả$`) })).toBeVisible()

  await expectAuditRow(payoutId, 'Duyệt rút tiền')
})

test('orders to review: money arriving late for another tier, and an amount mismatch', async () => {
  const buyer = await register('e2elate')
  const tier1 = tiers.find((t) => t.level === 1)!
  const tier2 = tiers.find((t) => t.level === 2)!

  // Order A (Tier 1) is cancelled; the buyer then subscribes to Tier 2; A's money arrives after all (TSD GĐ6 S5).
  const late = await createOrder(buyer, tier1)
  const cancel = await api.post(`/v1/checkout/orders/${late.order.id}/cancel`, { headers: bearer(buyer.token) })
  expect(cancel.status(), await cancel.text()).toBe(200)
  const current = await createOrder(buyer, tier2)
  await payOnFakePsp(current.checkout, current.order.invoiceNumber)
  await payAgain(late.order.invoiceNumber)
  const lateOrder = await orderOf(buyer, late.order.id)
  expect(lateOrder).toMatchObject({ status: 'PAID', needsReview: true })

  await page.getByRole('navigation', { name: 'Điều hướng quản trị' }).getByRole('link', { name: 'Đơn cần xem lại' }).click()
  await expect(page.getByRole('heading', { name: 'Đơn cần xem lại' })).toBeVisible()
  await page.getByLabel('Mã đơn').fill(lateOrder.invoiceNumber)
  await page.getByLabel('Mã đơn').press('Enter')
  await expect(page).toHaveURL(new RegExp(`/payments/review\\?q=${lateOrder.invoiceNumber}$`))
  await page.getByRole('row', { name: `Đơn ${lateOrder.invoiceNumber}, Thành công` }).click()
  const detail = page.getByTestId('order-detail')
  await expect(detail.getByText('Tier 1')).toBeVisible()
  await expect(detail.getByText(`@${buyer.username}`)).toBeVisible()
  await expect(detail.getByText('Đơn này được trả muộn cho tier khác với subscription hiện tại của người mua.')).toBeVisible()
  await expect(detail.getByRole('button', { name: /Duyệt|Từ chối/ })).toHaveCount(0)

  // Amount mismatch: an IPN for a pending order with the wrong amount (needs the dev IPN secret; skipped otherwise).
  const pending = await createOrder(buyer, tier2)
  const txn = randomUUID()
  const ipn = await api.post('/v1/webhooks/sepay', {
    headers: { 'X-Secret-Key': IPN_SECRET, 'Content-Type': 'application/json' },
    data: {
      timestamp: Math.floor(Date.now() / 1000),
      notification_type: 'ORDER_PAID',
      order: { id: `o-${txn}`, order_status: 'CAPTURED', order_currency: 'VND', order_amount: '1000.00', order_invoice_number: pending.order.invoiceNumber },
      transaction: { id: txn, payment_method: 'BANK_TRANSFER', transaction_status: 'APPROVED', transaction_amount: '1000', transaction_currency: 'VND' },
    },
  })
  test.skip(ipn.status() === 401, 'E2E_SEPAY_IPN_SECRET does not match the stack: amount mismatch not produced')
  expect(ipn.status(), await ipn.text()).toBe(200)
  expect(await orderOf(buyer, pending.order.id)).toMatchObject({ status: 'FAILED', failureReason: 'AMOUNT_MISMATCH' })

  await goInApp(`/payments/review?status=FAILED&q=${pending.order.invoiceNumber}`)
  await page.getByRole('row', { name: `Đơn ${pending.order.invoiceNumber}, Thất bại` }).click()
  await expect(detail.getByText('Số tiền không khớp')).toBeVisible()
  await expect(detail.getByText(/Cổng thanh toán báo số tiền khác với đơn/)).toBeVisible()
})
