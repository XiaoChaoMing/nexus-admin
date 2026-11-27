import { expect, test, type Page } from '@playwright/test'

/**
 * Gift catalogue (Working Plan 2026-11-27-donate WP7, §9) on the real stack through the Vite proxy: billing behind the
 * Nginx edge and the dev seed admin. The item is created here with a unique name, so the run does not depend on
 * `billing gift seed-demo`.
 */

const ADMIN = { login: 'admin@nexuslive.dev', password: process.env.E2E_SEED_PASSWORD ?? 'nexuslive123' }

test.describe.configure({ mode: 'serial', timeout: 120_000 })

let page: Page
const name = `E2E quà ${Date.now().toString(36)}`

/** Names in the viewers' picker (`GET /v1/gift-items`, public, active items only). */
async function publicNames(): Promise<string[]> {
  const res = await page.request.get('/v1/gift-items')
  expect(res.status()).toBe(200)
  const { data } = (await res.json()) as { data: { items: { name: string }[] } }
  return data.items.map((i) => i.name)
}

/** Row by its accessible name "<name>, 10.000 ₫, Đang bật" (Intl puts a no-break space before ₫). */
const row = (price: string, status: string) => page.getByRole('row', { name: new RegExp(`^${name}, ${price.replace('.', '\\.')}\\s₫, ${status}$`) })

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ locale: 'vi-VN', viewport: { width: 1440, height: 900 } })
  await page.goto('/login')
  await page.getByLabel('Email hoặc tên người dùng').fill(ADMIN.login)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(ADMIN.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(/\/creator-applications$/)
})

test.afterAll(async () => {
  await page?.close()
})

test('an admin creates a gift item and it appears in the table and the picker', async () => {
  const nav = page.getByRole('navigation', { name: 'Điều hướng quản trị' })
  await nav.getByRole('link', { name: 'Vật phẩm' }).click()
  await expect(page.getByRole('heading', { name: 'Vật phẩm' })).toBeVisible()

  await page.getByRole('button', { name: 'Thêm vật phẩm' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thêm vật phẩm' })
  // Submitting empty shows the field errors without calling billing.
  await dialog.getByRole('button', { name: 'Tạo vật phẩm' }).click()
  await expect(dialog.getByText('Chọn một biểu tượng.')).toBeVisible()

  await dialog.getByLabel('Tên', { exact: true }).fill(name)
  await dialog.getByLabel('Giá (₫)').fill('10.000')
  await dialog.getByLabel('Thứ tự').fill('99')
  await dialog.getByTitle('Hoa hồng').click()
  await expect(dialog.getByRole('radio', { name: 'Hoa hồng' })).toBeChecked()
  await dialog.getByRole('button', { name: 'Tạo vật phẩm' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByText(`Đã tạo ${name}`)).toBeVisible()
  await expect(row('10.000', 'Đang bật')).toBeVisible()
  expect(await publicNames()).toContain(name)
})

test('editing the price sends the change and updates the row', async () => {
  await page.getByRole('button', { name: `Sửa ${name}` }).click()
  const dialog = page.getByRole('dialog', { name: 'Sửa vật phẩm' })
  await expect(dialog.getByLabel('Tên', { exact: true })).toHaveValue(name)

  const patch = page.waitForRequest((req) => req.method() === 'PATCH' && req.url().includes('/v1/admin/gift-items/'))
  await dialog.getByLabel('Giá (₫)').fill('20000')
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click()
  // Partial PATCH: only the changed field.
  expect((await patch).postDataJSON()).toEqual({ price: 20000 })

  await expect(dialog).toBeHidden()
  await expect(row('20.000', 'Đang bật')).toBeVisible()
})

test('turning the item off moves it to Đã tắt and removes it from the picker', async () => {
  await page.getByRole('button', { name: `Tắt ${name}` }).click()
  await expect(page.getByText(`Đã tắt ${name}`)).toBeVisible()
  await expect(row('20.000', 'Đã tắt')).toBeVisible()

  await page.getByRole('tab', { name: 'Đang bật' }).click()
  await expect(page).toHaveURL(/\/gift-items\?active=true$/)
  await expect(page.getByRole('row', { name: new RegExp(`^${name},`) })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Đã tắt' }).click()
  await expect(row('20.000', 'Đã tắt')).toBeVisible()

  await expect.poll(publicNames).not.toContain(name)
})
