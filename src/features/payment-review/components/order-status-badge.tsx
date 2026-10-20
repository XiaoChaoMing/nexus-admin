import { useTranslation } from 'react-i18next'
import { StatusPill, type PillTone } from '@/components/admin/status-pill'
import type { OrderStatus } from '@/features/payment-review/types'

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
