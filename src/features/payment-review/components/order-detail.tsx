import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ArrowUpRightIcon, CopyIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Banner } from '@/components/admin/banner'
import { DetailError, DetailPanel, DetailSkeleton, Field, Section } from '@/components/admin/detail-panel'
import { Button } from '@/components/ui/button'
import { formatTimeDate } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { UserHandle } from '@/features/users/components/user-handle'
import { OrderStatusBadge, OrderTypeLabel } from '@/features/payment-review/components/order-status-badge'
import { useReviewOrder } from '@/features/payment-review/hooks/use-review-orders'
import { receivedAt, reviewNote } from '@/features/payment-review/lib/review'
import type { AdminOrder } from '@/features/payment-review/types'

function OrderBody({ order }: { order: AdminOrder }) {
  const { t } = useTranslation('paymentReview')
  const note = reviewNote(order)
  const paid = receivedAt(order)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.invoiceNumber)
      toast.success(t('detail.copied'))
    } catch {
      toast.error(t('detail.copyFailed'))
    }
  }

  return (
    <>
      <Section title={t('detail.order')}>
        <dl>
          <Field label={t('detail.invoice')}>
            <span className="flex items-center gap-2">
              <span className="font-medium">{order.invoiceNumber}</span>
              <Button variant="ghost" size="icon-xs" aria-label={t('detail.copy')} onClick={() => void copy()}>
                <CopyIcon />
              </Button>
            </span>
          </Field>
          <Field label={t('detail.orderType')}>
            <OrderTypeLabel type={order.orderType} />
          </Field>
          {order.kind && <Field label={t('detail.kind')}>{t(`kind.${order.kind}`)}</Field>}
          {order.tier && <Field label={t('detail.tier')}>{order.tier.name}</Field>}
          {order.channel && (
            <Field label={t('detail.channel')}>
              <Link to={`/channels/${encodeURIComponent(order.channel.id)}`} className="text-primary hover:underline">
                {order.channel.displayName}
              </Link>
            </Field>
          )}
          <Field label={t('detail.amount')}>
            <span className="font-semibold tabular-nums">{formatMoney(order.amount)}</span>
          </Field>
          <Field label={t('detail.method')}>{order.paymentMethod ? t(`method.${order.paymentMethod}`) : t('method.none')}</Field>
          <Field label={t('detail.createdAt')}>{formatTimeDate(order.createdAt, { seconds: true })}</Field>
          <Field label={t('detail.paidAt')}>{paid ? formatTimeDate(paid, { seconds: true }) : '—'}</Field>
          {order.failureReason && (
            <Field label={t('detail.failureReason')}>
              <span className="font-medium text-destructive-text">{t(`failureReason.${order.failureReason}`)}</span>
            </Field>
          )}
          {order.pspRef && <Field label={t('detail.pspRef')}>{order.pspRef}</Field>}
        </dl>
      </Section>

      <Section title={t('detail.buyer')}>
        <div className="flex items-center gap-2.5 py-1">
          <UserHandle id={order.userId} className="flex-1 text-headline-sm text-foreground" />
          <Link to={`/users/${encodeURIComponent(order.userId)}`} className="inline-flex items-center gap-1 text-body-md font-medium text-primary hover:underline">
            {t('detail.viewUser')}
            <ArrowUpRightIcon className="size-4" aria-hidden />
          </Link>
        </div>
      </Section>

      {note && <Banner tone="info">{t(`note.${note}`)}</Banner>}
      <p className="text-label-sm text-muted-foreground">{t('detail.readOnly')}</p>
    </>
  )
}

/** Đơn cần xem lại — read-only panel (brief GĐ6 A3); the URL carries the invoice number. */
export function OrderDetailPanel({ invoice, onClose }: { invoice: string; onClose: () => void }) {
  const { t } = useTranslation('paymentReview')
  const { data: order, isPending, error, refetch } = useReviewOrder(invoice)

  let body
  if (isPending) body = <DetailSkeleton />
  else if (error) body = <DetailError message={t('detail.loadError')} onRetry={() => void refetch()} />
  else if (!order) body = <DetailError message={t('detail.notFound')} />
  else body = <OrderBody order={order} />

  const heading = order ? (
    <span className="flex min-w-0 items-center gap-2.5">
      <OrderStatusBadge status={order.status} />
      <span className="truncate">{order.invoiceNumber}</span>
    </span>
  ) : (
    t('detail.label')
  )

  return (
    <DetailPanel label={t('detail.label')} heading={heading} testId="order-detail" onClose={onClose}>
      {body}
    </DetailPanel>
  )
}
