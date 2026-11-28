import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { DataTable, type Column } from '@/components/admin/data-table'
import { FilterBar, FilterInput, FilterSelect } from '@/components/admin/filter-bar'
import { AdminPage, MasterDetail } from '@/components/admin/page-layout'
import { Button } from '@/components/ui/button'
import { formatShortDateTime } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { UserHandle } from '@/features/users/components/user-handle'
import { OrderStatusBadge, OrderTypeLabel } from '@/features/payment-review/components/order-status-badge'
import { OrderDetailPanel } from '@/features/payment-review/components/order-detail'
import { useReviewOrders } from '@/features/payment-review/hooks/use-review-orders'
import { isInvoicePrefix, parseReviewFilters, receivedAt, reviewFiltersSearch } from '@/features/payment-review/lib/review'
import { REVIEW_STATUS_FILTERS, type AdminOrder, type ReviewFilters } from '@/features/payment-review/types'

/** Mã đơn: submitted with Enter; letters and digits only (billing rejects anything else). */
function InvoiceSearch({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const { t } = useTranslation('paymentReview')
  const [draft, setDraft] = useState(value)
  const [invalid, setInvalid] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const q = draft.trim()
    if (q && !isInvoicePrefix(q)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    onSearch(q.toUpperCase())
  }

  return (
    <form role="search" onSubmit={submit} className="flex flex-col gap-1">
      <FilterInput
        label={t('filter.invoice')}
        type="search"
        value={draft}
        maxLength={32}
        placeholder={t('filter.invoicePlaceholder')}
        invalid={invalid}
        className="w-70"
        onChange={(e) => setDraft(e.target.value)}
      />
      {invalid && (
        <p role="alert" className="text-label-sm text-destructive-text">
          {t('filter.invoiceInvalid')}
        </p>
      )}
    </form>
  )
}

/** /payments/review[/:invoice]?status=&q= — read-only list of paid-but-unapplied orders (brief GĐ6 A3). */
export function PaymentReviewPage() {
  const { t } = useTranslation('paymentReview')
  const { invoice } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const filters = parseReviewFilters(params)
  const list = useReviewOrders(filters)
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const filtered = filters.status !== 'ALL' || filters.q !== ''

  const go = (next: string | undefined, nextFilters: ReviewFilters = filters) =>
    navigate(`/payments/review${next ? `/${encodeURIComponent(next)}` : ''}${reviewFiltersSearch(nextFilters)}`)
  const close = () => go(undefined)

  const columns: Column<AdminOrder>[] = [
    { id: 'invoice', header: t('table.invoice'), cell: (o) => <span className="font-semibold">{o.invoiceNumber}</span>, className: 'whitespace-nowrap' },
    { id: 'buyer', header: t('table.buyer'), cell: (o) => <UserHandle id={o.userId} link className="font-semibold" />, className: 'max-w-36 truncate' },
    { id: 'orderType', header: t('table.orderType'), cell: (o) => <OrderTypeLabel type={o.orderType} />, className: 'whitespace-nowrap' },
    { id: 'channel', header: t('table.channel'), cell: (o) => o.channel?.displayName ?? '—', className: 'max-w-40 truncate' },
    { id: 'tier', header: t('table.tier'), cell: (o) => o.tier?.name ?? '—', className: 'whitespace-nowrap' },
    { id: 'amount', header: t('table.amount'), cell: (o) => <span className="font-semibold">{formatMoney(o.amount)}</span>, numeric: true },
    { id: 'status', header: t('table.status'), cell: (o) => <OrderStatusBadge status={o.status} /> },
    {
      id: 'paidAt',
      header: t('table.paidAt'),
      cell: (o) => {
        const at = receivedAt(o)
        return at ? <time dateTime={at}>{formatShortDateTime(at)}</time> : '—'
      },
      className: 'whitespace-nowrap',
    },
  ]

  return (
    <AdminPage title={t('title')} subtitle={t('subtitle')}>
      <FilterBar label={t('filter.label')}>
        <FilterSelect
          label={t('filter.status')}
          value={filters.status}
          options={REVIEW_STATUS_FILTERS.map((value) => ({ value, label: t(`filter.statusOption.${value}`) }))}
          onChange={(status) => go(undefined, { ...filters, status })}
        />
        <InvoiceSearch key={filters.q} value={filters.q} onSearch={(q) => go(undefined, { ...filters, q })} />
        {filtered && (
          <Button variant="ghost" size="sm" className="h-9" onClick={() => go(undefined, { status: 'ALL', q: '' })}>
            {t('filter.clear')}
          </Button>
        )}
      </FilterBar>

      <MasterDetail
        placeholder={t('detail.placeholder')}
        onClose={close}
        table={
          <DataTable
            testId="review-orders-table"
            caption={t('table.caption')}
            columns={columns}
            rows={items}
            rowKey={(o) => o.id}
            rowLabel={(o) => t('table.rowLabel', { invoice: o.invoiceNumber, status: t(`status.${o.status}`) })}
            selectedKey={items.find((o) => o.invoiceNumber === invoice)?.id}
            onSelect={(o) => go(o.invoiceNumber)}
            loading={list.isPending}
            error={list.error ? t('table.loadError') : null}
            onRetry={() => void list.refetch()}
            empty={filtered ? t('table.emptyFiltered') : t('table.empty')}
            hasMore={list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => void list.fetchNextPage()}
            endLabel={t('table.end')}
            minWidth="min-w-[880px]"
          />
        }
        detail={invoice ? <OrderDetailPanel key={invoice} invoice={invoice} onClose={close} /> : null}
      />
    </AdminPage>
  )
}
