import { createElement, useState } from 'react'
import { PencilIcon, PlusIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { DataTable, type Column } from '@/components/admin/data-table'
import { AdminPage } from '@/components/admin/page-layout'
import { StatusPill } from '@/components/admin/status-pill'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatShortDateTime } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { GiftItemDialog } from '@/features/gift-items/components/gift-item-dialog'
import { useGiftItems, useToggleGiftItem } from '@/features/gift-items/hooks/use-gift-items'
import { giftIconOf, isGiftIcon } from '@/features/gift-items/lib/gift-icons'
import { giftItemTabSearch, parseGiftItemTab } from '@/features/gift-items/lib/gift-items'
import { GIFT_ITEM_TABS, type AdminGiftItem, type GiftItemTab } from '@/features/gift-items/types'

function ActivePill({ active }: { active: boolean }) {
  const { t } = useTranslation('giftItems')

  return (
    <StatusPill tone={active ? 'success' : 'neutral'} data-active={active}>
      {active ? t('status.active') : t('status.inactive')}
    </StatusPill>
  )
}

function GiftIconCell({ icon }: { icon: string }) {
  const { t } = useTranslation('giftItems')
  return (
    <span className="flex size-8 items-center justify-center rounded-lg bg-card text-primary">
      {createElement(giftIconOf(icon), { className: 'size-5', 'aria-hidden': true })}
      <span className="sr-only">{isGiftIcon(icon) ? t(`icon.${icon}`) : icon}</span>
    </span>
  )
}

/** /gift-items?active= — the catalogue viewers pick gifts from (TSD 2026-11-27-donate S2); the tab lives in the URL. */
export function GiftItemsPage() {
  const { t } = useTranslation('giftItems')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tab = parseGiftItemTab(params)
  const list = useGiftItems(tab)
  const toggle = useToggleGiftItem()
  // item null creates; the item stays while the dialog fades out so its title does not flip.
  const [dialog, setDialog] = useState<{ open: boolean; item: AdminGiftItem | null }>({ open: false, item: null })

  const columns: Column<AdminGiftItem>[] = [
    { id: 'icon', header: t('table.icon'), cell: (g) => <GiftIconCell icon={g.icon} />, className: 'w-16' },
    { id: 'name', header: t('table.name'), cell: (g) => <span className="font-medium text-foreground">{g.name}</span>, className: 'max-w-56 truncate' },
    { id: 'price', header: t('table.price'), cell: (g) => <span className="font-semibold">{formatMoney(g.price)}</span>, numeric: true },
    { id: 'sortOrder', header: t('table.sortOrder'), cell: (g) => g.sortOrder, numeric: true },
    { id: 'active', header: t('table.active'), cell: (g) => <ActivePill active={g.active} /> },
    {
      id: 'updatedAt',
      header: t('table.updatedAt'),
      cell: (g) => <time dateTime={g.updatedAt}>{formatShortDateTime(g.updatedAt)}</time>,
      className: 'whitespace-nowrap',
    },
    {
      id: 'actions',
      header: t('table.actions'),
      srOnlyHeader: true,
      cell: (g) => (
        <span className="flex justify-end gap-1.5">
          <Button
            variant="outline"
            size="sm"
            loading={toggle.isPending && toggle.variables?.id === g.id}
            aria-label={g.active ? t('toggle.deactivateLabel', { name: g.name }) : t('toggle.activateLabel', { name: g.name })}
            onClick={() => toggle.mutate(g)}
          >
            {g.active ? t('toggle.deactivate') : t('toggle.activate')}
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t('table.edit', { name: g.name })} onClick={() => setDialog({ open: true, item: g })}>
            <PencilIcon />
          </Button>
        </span>
      ),
      className: 'w-40',
    },
  ]

  return (
    <AdminPage
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        <Button onClick={() => setDialog({ open: true, item: null })}>
          <PlusIcon aria-hidden />
          {t('create')}
        </Button>
      }
    >
      <Tabs value={tab} onValueChange={(v) => navigate(`/gift-items${giftItemTabSearch(v as GiftItemTab)}`)}>
        <TabsList aria-label={t('tab.label')}>
          {GIFT_ITEM_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`tab.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        testId="gift-items-table"
        caption={t('table.caption')}
        columns={columns}
        rows={list.data?.items ?? []}
        rowKey={(g) => g.id}
        rowLabel={(g) => t('table.rowLabel', { name: g.name, price: formatMoney(g.price), status: g.active ? t('status.active') : t('status.inactive') })}
        loading={list.isPending}
        error={list.error ? t('table.loadError') : null}
        onRetry={() => void list.refetch()}
        empty={tab === 'ALL' ? t('table.empty') : t('table.emptyFiltered')}
        minWidth="min-w-[760px]"
      />

      <GiftItemDialog open={dialog.open} item={dialog.item} onClose={() => setDialog((d) => ({ ...d, open: false }))} />
    </AdminPage>
  )
}
