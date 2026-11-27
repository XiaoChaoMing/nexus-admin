import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeAll, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { GiftItemsPage } from '@/features/gift-items/components/gift-items-page'
import { giftItemKeys } from '@/features/gift-items/hooks/use-gift-items'
import type { AdminGiftItem, GiftItemTab } from '@/features/gift-items/types'

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

const plain = (html: string) => html.replace(/ | /g, ' ')

function gift(overrides: Partial<AdminGiftItem> = {}): AdminGiftItem {
  return {
    id: 'g1',
    name: 'Hoa hồng',
    price: { amount: 10000, currency: 'VND' },
    icon: 'rose',
    sortOrder: 2,
    active: true,
    createdAt: '2026-11-27T08:00:00Z',
    updatedAt: '2026-11-27T08:00:00Z',
    ...overrides,
  }
}

/** SSR never runs the query functions: `seed` puts the list (or an error) in the cache, nothing seeded = loading. */
function render(path: string, seed: (client: QueryClient) => void = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } })
  seed(client)

  return plain(
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/gift-items" element={<GiftItemsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  )
}

const list = (tab: GiftItemTab, items: AdminGiftItem[]) => (c: QueryClient) => c.setQueryData(giftItemKeys.list(tab), { items })

describe('GiftItemsPage', () => {
  it('shows skeleton rows while loading', () => {
    const html = render('/gift-items')
    expect(html).toContain('Vật phẩm')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('Thêm vật phẩm')
  })

  it('lists items with the price, a text status and the row actions', () => {
    const html = render('/gift-items', list('ALL', [gift(), gift({ id: 'g2', name: 'Kim cương', icon: 'diamond', price: { amount: 50000, currency: 'VND' }, active: false })]))

    expect(html).toMatch(/Tất cả.*Đang bật.*Đã tắt/s)
    expect(html).toContain('10.000 ₫')
    expect(html).toContain('50.000 ₫')
    expect(html).toMatch(/data-active="true"[^>]*>Đang bật</)
    expect(html).toMatch(/data-active="false"[^>]*>Đã tắt</)
    expect(html).toContain('aria-label="Hoa hồng, 10.000 ₫, Đang bật"')
    expect(html).toContain('aria-label="Tắt Hoa hồng"')
    expect(html).toContain('aria-label="Bật Kim cương"')
    expect(html).toContain('aria-label="Sửa Kim cương"')
    expect(html).toMatch(/<span class="sr-only">Kim cương<\/span>/)
  })

  it('reads the tab from the URL and has its own empty text', () => {
    const html = render('/gift-items?active=false', list('INACTIVE', []))
    expect(html).toMatch(/aria-selected="true"[^>]*>Đã tắt</)
    expect(html).toContain('Không có vật phẩm phù hợp.')

    expect(render('/gift-items', list('ALL', []))).toContain('Chưa có vật phẩm nào.')
  })

  it('shows an unknown icon key as text instead of failing', () => {
    expect(render('/gift-items', list('ALL', [gift({ icon: 'unicorn' })]))).toContain('<span class="sr-only">unicorn</span>')
  })

  it('offers a retry when the list fails', () => {
    const html = render('/gift-items', (c) => {
      c.getQueryCache()
        .build(c, { queryKey: giftItemKeys.list('ALL') })
        .setState({ status: 'error', error: new Error('down'), fetchStatus: 'idle' })
    })
    expect(html).toContain('Không tải được danh mục vật phẩm.')
    expect(html).toContain('Thử lại')
  })
})
