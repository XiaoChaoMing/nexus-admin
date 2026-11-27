import { useTranslation } from 'react-i18next'
import { StatusPill, type PillTone } from '@/components/admin/status-pill'
import type { OrderStatus, OrderType } from '@/features/payment-review/types'

/** Badge/Order Status (brief GĐ6 K0). */
const TONE: Record<OrderStatus, PillTone> = {
  PAID: 'success',
  PENDING: 'cyan',
  CANCELLED: 'neutral',
  FAILED: 'destructive',
  EXPIRED: 'neutral',
  VOIDED: 'warning',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation('paymentReview')

  return (
    <StatusPill tone={TONE[status]} data-status={status}>
      {t(`status.${status}`)}
    </StatusPill>
  )
}

/** Subscription or wallet top-up, always as text (a top-up has no channel or tier). */
export function OrderTypeLabel({ type }: { type: OrderType }) {
  const { t } = useTranslation('paymentReview')
  const topup = type === 'TOPUP'

  return (
    <StatusPill tone={topup ? 'cyan' : 'neutral'} data-order-type={type}>
      {t(topup ? 'orderType.TOPUP' : 'orderType.SUBSCRIPTION')}
    </StatusPill>
  )
}
