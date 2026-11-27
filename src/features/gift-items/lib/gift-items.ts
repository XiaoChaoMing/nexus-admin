import { z } from 'zod'
import { isApiError } from '@/lib/api-error'
import { describeError, type ErrorMessage } from '@/lib/error-message'
import { codePointLength } from '@/lib/text'
import { isGiftIcon } from '@/features/gift-items/lib/gift-icons'
import type { AdminGiftItem, GiftItemBody, GiftItemTab } from '@/features/gift-items/types'

/** `/gift-items?active=true|false` → tab, like the API filter; anything else is Tất cả. */
export function parseGiftItemTab(params: URLSearchParams): GiftItemTab {
  const raw = params.get('active')
  if (raw === 'true') return 'ACTIVE'
  if (raw === 'false') return 'INACTIVE'
  return 'ALL'
}

export function giftItemTabSearch(tab: GiftItemTab): string {
  if (tab === 'ALL') return ''
  return `?active=${tab === 'ACTIVE'}`
}

// Limits of billing (`entity.NewGiftItem`, gift_items CHECKs).
export const GIFT_NAME_MAX = 40
export const GIFT_PRICE_MIN = 1_000
export const GIFT_PRICE_MAX = 5_000_000
const SORT_ORDER_LIMIT = 2_147_483_647 // Postgres integer

export type GiftItemField = 'name' | 'price' | 'icon' | 'sortOrder'
const FIELDS: readonly GiftItemField[] = ['name', 'price', 'icon', 'sortOrder']

/** Message key of a field error, shared by the form schema and billing's 400 `VALIDATION_FAILED` details. */
export const fieldErrorKey = (field: GiftItemField) => `giftItems:form.errors.${field}` as const

// Price and sort order are typed as text: "10.000" and "10 000" are accepted as 10000.
export const giftItemSchema = z.object({
  name: z
    .string()
    .trim()
    .refine((v) => codePointLength(v) >= 1 && codePointLength(v) <= GIFT_NAME_MAX, fieldErrorKey('name')),
  price: z
    .string()
    .transform((v) => Number(v.replace(/[\s.,]/g, '')))
    .refine((v) => Number.isInteger(v) && v >= GIFT_PRICE_MIN && v <= GIFT_PRICE_MAX, fieldErrorKey('price')),
  icon: z.string().refine(isGiftIcon, fieldErrorKey('icon')),
  sortOrder: z
    .string()
    .transform((v) => Number(v.trim()))
    .refine((v) => Number.isInteger(v) && Math.abs(v) <= SORT_ORDER_LIMIT, fieldErrorKey('sortOrder')),
  active: z.boolean(),
})

export type GiftItemForm = z.input<typeof giftItemSchema>

/** Form values of an item being edited, or of a new one (no icon picked yet, on, first in the list). */
export function toFormValues(item?: AdminGiftItem): GiftItemForm {
  if (!item) return { name: '', price: '', icon: '', sortOrder: '0', active: true }

  return { name: item.name, price: String(item.price.amount), icon: item.icon, sortOrder: String(item.sortOrder), active: item.active }
}

/** PATCH body: only the fields that differ from the item as loaded (empty when nothing changed). */
export function giftItemPatch(before: AdminGiftItem, values: GiftItemBody): Partial<GiftItemBody> {
  const patch: Partial<GiftItemBody> = {}
  if (values.name !== before.name) patch.name = values.name
  if (values.price !== before.price.amount) patch.price = values.price
  if (values.icon !== before.icon) patch.icon = values.icon
  if (values.sortOrder !== before.sortOrder) patch.sortOrder = values.sortOrder
  if (values.active !== before.active) patch.active = values.active

  return patch
}

export type GiftItemError = ErrorMessage & {
  /** Fields billing rejected (400 `VALIDATION_FAILED` details); shown under each field, the dialog stays open. */
  fields: GiftItemField[]
  /** The item is gone (404): close and reload the list. */
  stale: boolean
}

/** Errors of create / update / toggle (TSD 2026-11-27-donate §6) → message keys. */
export function describeGiftItemError(err: unknown): GiftItemError {
  if (isApiError(err) && err.code === 'VALIDATION_FAILED') {
    const fields = FIELDS.filter((f) => f in err.details)
    if (fields.length) return { key: 'common:errors.VALIDATION_FAILED', fields, stale: false }
  }
  if (isApiError(err) && err.status === 404) return { key: 'giftItems:errors.notFound', fields: [], stale: true }

  return { ...describeError(err), fields: [], stale: false }
}
