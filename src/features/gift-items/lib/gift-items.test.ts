import { GiftIcon } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api-error'
import { GIFT_ICON_COMPONENTS, giftIconOf, isGiftIcon } from '@/features/gift-items/lib/gift-icons'
import { describeGiftItemError, giftItemPatch, giftItemSchema, giftItemTabSearch, parseGiftItemTab, toFormValues } from '@/features/gift-items/lib/gift-items'
import { GIFT_ICONS, type AdminGiftItem } from '@/features/gift-items/types'

const item: AdminGiftItem = {
  id: 'g1',
  name: 'Hoa hồng',
  price: { amount: 10000, currency: 'VND' },
  icon: 'rose',
  sortOrder: 2,
  active: true,
  createdAt: '2026-11-27T08:00:00Z',
  updatedAt: '2026-11-27T08:00:00Z',
}

const valid = { name: '  Hoa hồng ', price: '10.000', icon: 'rose', sortOrder: '2', active: true }
const issues = (values: Record<string, unknown>) => {
  const result = giftItemSchema.safeParse({ ...valid, ...values })
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}:${i.message}`)
}

describe('giftItemSchema', () => {
  it('trims the name and reads "10.000" as a whole number', () => {
    expect(giftItemSchema.parse(valid)).toEqual({ name: 'Hoa hồng', price: 10000, icon: 'rose', sortOrder: 2, active: true })
    expect(giftItemSchema.parse({ ...valid, price: '5 000 000', sortOrder: '-1' })).toMatchObject({ price: 5_000_000, sortOrder: -1 })
  })

  it('needs a name of 1–40 characters after trim (code points, like billing)', () => {
    expect(issues({ name: '   ' })).toEqual(['name:giftItems:form.errors.name'])
    expect(issues({ name: 'a'.repeat(41) })).toEqual(['name:giftItems:form.errors.name'])
    expect(issues({ name: '🌹'.repeat(40) })).toEqual([])
  })

  it('keeps the price within 1.000–5.000.000 đồng', () => {
    expect(issues({ price: '999' })).toEqual(['price:giftItems:form.errors.price'])
    expect(issues({ price: '5000001' })).toEqual(['price:giftItems:form.errors.price'])
    expect(issues({ price: '' })).toEqual(['price:giftItems:form.errors.price'])
    expect(issues({ price: '12a' })).toEqual(['price:giftItems:form.errors.price'])
    expect(issues({ price: '1000' })).toEqual([])
  })

  it('accepts only icons of the fixed set and an integer order', () => {
    expect(issues({ icon: '' })).toEqual(['icon:giftItems:form.errors.icon'])
    expect(issues({ icon: 'unicorn' })).toEqual(['icon:giftItems:form.errors.icon'])
    expect(issues({ sortOrder: '1.5' })).toEqual(['sortOrder:giftItems:form.errors.sortOrder'])
    expect(issues({ sortOrder: 'x' })).toEqual(['sortOrder:giftItems:form.errors.sortOrder'])
  })
})

describe('gift icons', () => {
  it('maps every key billing accepts to its own icon', () => {
    expect(Object.keys(GIFT_ICON_COMPONENTS).sort()).toEqual([...GIFT_ICONS].sort())
    expect(new Set(Object.values(GIFT_ICON_COMPONENTS)).size).toBe(GIFT_ICONS.length)
  })

  it('falls back to a gift box for a key this console does not know', () => {
    expect(isGiftIcon('rose')).toBe(true)
    expect(isGiftIcon('unicorn')).toBe(false)
    expect(giftIconOf('rose')).toBe(GIFT_ICON_COMPONENTS.rose)
    expect(giftIconOf('unicorn')).toBe(GiftIcon)
  })
})

describe('form values and patch', () => {
  it('starts a new item on, without an icon, at order 0', () => {
    expect(toFormValues()).toEqual({ name: '', price: '', icon: '', sortOrder: '0', active: true })
    expect(toFormValues(item)).toEqual({ name: 'Hoa hồng', price: '10000', icon: 'rose', sortOrder: '2', active: true })
  })

  it('sends only the changed fields', () => {
    const same = giftItemSchema.parse(toFormValues(item))
    expect(giftItemPatch(item, same)).toEqual({})
    expect(giftItemPatch(item, { ...same, price: 12000 })).toEqual({ price: 12000 })
    expect(giftItemPatch(item, { ...same, name: 'Hoa', icon: 'heart', sortOrder: 0, active: false })).toEqual({
      name: 'Hoa',
      icon: 'heart',
      sortOrder: 0,
      active: false,
    })
  })
})

describe('tabs', () => {
  it('follow the API filter in the URL', () => {
    expect(parseGiftItemTab(new URLSearchParams('active=true'))).toBe('ACTIVE')
    expect(parseGiftItemTab(new URLSearchParams('active=false'))).toBe('INACTIVE')
    expect(parseGiftItemTab(new URLSearchParams('active=maybe'))).toBe('ALL')
    expect(giftItemTabSearch('ALL')).toBe('')
    expect(giftItemTabSearch('ACTIVE')).toBe('?active=true')
    expect(giftItemTabSearch('INACTIVE')).toBe('?active=false')
  })
})

describe('describeGiftItemError', () => {
  it('keeps rejected fields in the dialog', () => {
    const err = new ApiError(400, 'VALIDATION_FAILED', 'validation failed', { price: 'MIN', icon: 'ENUM' })
    expect(describeGiftItemError(err)).toEqual({ key: 'common:errors.VALIDATION_FAILED', fields: ['price', 'icon'], stale: false })
  })

  it('reloads on 404 and falls back to the generic mapping otherwise', () => {
    expect(describeGiftItemError(new ApiError(404, 'NOT_FOUND', 'not found'))).toEqual({ key: 'giftItems:errors.notFound', fields: [], stale: true })
    expect(describeGiftItemError(new ApiError(400, 'VALIDATION_FAILED', 'bad', { other: 'X' }))).toMatchObject({
      key: 'common:errors.VALIDATION_FAILED',
      fields: [],
      stale: false,
    })
    expect(describeGiftItemError(new ApiError(403, 'FORBIDDEN', 'no'))).toMatchObject({ key: 'common:errors.FORBIDDEN', stale: false })
    expect(describeGiftItemError(new Error('boom'))).toMatchObject({ key: 'common:errors.fallback', fields: [] })
  })
})
