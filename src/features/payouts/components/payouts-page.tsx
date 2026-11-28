import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { DataTable, type Column } from '@/components/admin/data-table'
import { AdminPage, MasterDetail } from '@/components/admin/page-layout'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatShortDateTime } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ChannelAvatar } from '@/features/channels/components/channel-status-badge'
import { UserHandle } from '@/features/users/components/user-handle'
import { PayoutDetailPanel } from '@/features/payouts/components/payout-detail'
import { PayoutStatusBadge } from '@/features/payouts/components/payout-status-badge'
import { usePayoutList, usePendingPayoutCount } from '@/features/payouts/hooks/use-payouts'
import { bankShort, isUnderfunded, parsePayoutTab, payoutTabSearch } from '@/features/payouts/lib/payouts'
import { PAYOUT_TABS, type AdminPayout, type PayoutTab } from '@/features/payouts/types'

/** /payouts[/:id]?status= — the tab and the open request live in the URL (linkable, kept across the 30 s refresh). */
export function PayoutsPage() {
  const { t } = useTranslation('payouts')
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tab = parsePayoutTab(params)
  const list = usePayoutList(tab)
  const { data: pending } = usePendingPayoutCount()
  const items = list.data?.pages.flatMap((p) => p.items) ?? []

  const go = (nextId: string | undefined, nextTab: PayoutTab = tab) =>
    navigate(`/payouts${nextId ? `/${encodeURIComponent(nextId)}` : ''}${payoutTabSearch(nextTab)}`)
  const close = () => go(undefined)

  const columns: Column<AdminPayout>[] = [
    {
      id: 'channel',
      header: t('table.channel'),
      cell: (p) => (
        <span className="flex min-w-0 items-center gap-2">
          <ChannelAvatar name={p.channel.displayName} url={p.channel.avatarUrl} size="size-6" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-medium text-foreground">{p.channel.displayName}</span>
            <span className="truncate text-body-sm text-muted-foreground">@{p.channel.handle}</span>
          </span>
        </span>
      ),
      className: 'max-w-56',
    },
    { id: 'amount', header: t('table.amount'), cell: (p) => <span className="font-semibold">{formatMoney(p.amount)}</span>, numeric: true },
    { id: 'bank', header: t('table.bank'), cell: (p) => bankShort(p.bank), className: 'whitespace-nowrap tabular-nums' },
    ...(tab === 'REQUESTED'
      ? [
          {
            id: 'balance',
            header: t('table.balance'),
            cell: (p: AdminPayout) => (
              <span className={cn(isUnderfunded(p) && 'font-semibold text-destructive-text')}>
                {formatMoney(p.balance)}
                {isUnderfunded(p) && <span className="sr-only"> ({t('table.underfunded')})</span>}
              </span>
            ),
            numeric: true,
          },
        ]
      : []),
    {
      id: 'createdAt',
      header: t('table.createdAt'),
      cell: (p) => <time dateTime={p.createdAt}>{formatShortDateTime(p.createdAt)}</time>,
      className: 'whitespace-nowrap',
    },
    { id: 'status', header: t('table.status'), cell: (p) => <PayoutStatusBadge status={p.status} /> },
    {
      id: 'reviewer',
      header: t('table.reviewer'),
      cell: (p) => {
        const handler = p.settledBy ?? p.reviewedBy
        return handler ? <UserHandle id={handler.id} /> : <span className="text-subtle-foreground">—</span>
      },
      className: 'max-w-36 truncate',
    },
  ]

  const tabLabel = (value: PayoutTab) =>
    value === 'REQUESTED' && pending ? t('tab.REQUESTED_count', { count: pending.requested }) : t(`tab.${value}`)

  return (
    <AdminPage title={t('title')} subtitle={t('subtitle')}>
      <Tabs value={tab} onValueChange={(v) => go(undefined, v as PayoutTab)}>
        <TabsList aria-label={t('tab.label')}>
          {PAYOUT_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {tabLabel(value)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <MasterDetail
        placeholder={t('detail.placeholder')}
        onClose={close}
        table={
          <DataTable
            testId="payouts-table"
            caption={t('table.caption')}
            columns={columns}
            rows={items}
            rowKey={(p) => p.id}
            rowLabel={(p) => t('table.rowLabel', { channel: p.channel.displayName, amount: formatMoney(p.amount), status: t(`status.${p.status}`) })}
            selectedKey={id}
            onSelect={(p) => go(p.id)}
            loading={list.isPending}
            error={list.error ? t('table.loadError') : null}
            onRetry={() => void list.refetch()}
            empty={tab === 'REQUESTED' ? t('table.emptyRequested') : t('table.empty')}
            hasMore={list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => void list.fetchNextPage()}
            endLabel={t('table.end')}
            minWidth="min-w-[760px]"
          />
        }
        detail={id ? <PayoutDetailPanel key={id} id={id} onClose={close} /> : null}
      />
    </AdminPage>
  )
}
