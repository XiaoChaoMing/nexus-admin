import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useMessage } from '@/i18n/messages'
import { giftItemsApi } from '@/features/gift-items/api/gift-items-api'
import { describeGiftItemError, type GiftItemField } from '@/features/gift-items/lib/gift-items'
import type { AdminGiftItem, GiftItemBody, GiftItemTab } from '@/features/gift-items/types'

export const giftItemKeys = {
  all: ['admin', 'gift-items'] as const,
  list: (tab: GiftItemTab) => [...giftItemKeys.all, 'list', tab] as const,
}

export const SAVE_GIFT_ITEM_KEY = ['admin', 'gift-items', 'save'] as const

export function useGiftItems(tab: GiftItemTab) {
  return useQuery({ queryKey: giftItemKeys.list(tab), queryFn: ({ signal }) => giftItemsApi.list(tab, signal) })
}

/** After a write: every tab (an item moves between Đang bật and Đã tắt) and the audit log. */
function useRefresh() {
  const queryClient = useQueryClient()

  return () => {
    void queryClient.invalidateQueries({ queryKey: giftItemKeys.all })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] })
  }
}

export type GiftItemSave = { body: GiftItemBody } | { id: string; patch: Partial<GiftItemBody> }

/**
 * Create or edit from the dialog: success → toast + reload; fields billing rejected stay in the dialog; a vanished item
 * (404) closes it and reloads; anything else is a toast with the dialog still open so nothing typed is lost.
 */
export function useSaveGiftItem({ onDone, onFieldErrors }: { onDone: () => void; onFieldErrors: (fields: GiftItemField[]) => void }) {
  const { t } = useTranslation('giftItems')
  const msg = useMessage()
  const refresh = useRefresh()

  return useMutation({
    mutationKey: SAVE_GIFT_ITEM_KEY,
    mutationFn: (save: GiftItemSave) => ('patch' in save ? giftItemsApi.update(save.id, save.patch) : giftItemsApi.create(save.body)),
    onSuccess: (item, save) => {
      refresh()
      onDone()
      toast.success('patch' in save ? t('form.updated', { name: item.name }) : t('form.created', { name: item.name }))
    },
    onError: (err) => {
      const described = describeGiftItemError(err)
      if (described.fields.length) {
        onFieldErrors(described.fields)
        return
      }
      if (described.stale) {
        refresh()
        onDone()
      }
      toast.error(msg(described.key, described.values) ?? '')
    },
  })
}

/** Bật / Tắt from the row: `PATCH {active}`, then reload (the row leaves a filtered tab). */
export function useToggleGiftItem() {
  const { t } = useTranslation('giftItems')
  const msg = useMessage()
  const refresh = useRefresh()

  return useMutation({
    mutationFn: (item: AdminGiftItem) => giftItemsApi.update(item.id, { active: !item.active }),
    onSuccess: (item) => {
      refresh()
      toast.success(item.active ? t('toggle.activated', { name: item.name }) : t('toggle.deactivated', { name: item.name }))
    },
    onError: (err) => {
      const described = describeGiftItemError(err)
      refresh()
      toast.error(msg(described.key, described.values) ?? '')
    },
  })
}
