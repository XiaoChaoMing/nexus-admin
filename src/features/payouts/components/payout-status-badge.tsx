import { useTranslation } from 'react-i18next'
import { StatusPill, type PillTone } from '@/components/admin/status-pill'
import type { PayoutStatus } from '@/features/payouts/types'

/** Badge/Payout Status: Chờ duyệt (amber) · Đã chi trả (green) · Bị từ chối (red). */
const TONE: Record<PayoutStatus, PillTone> = { REQUESTED: 'warning', APPROVED: 'success', REJECTED: 'destructive' }

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const { t } = useTranslation('payouts')

  return (
    <StatusPill tone={TONE[status]} data-status={status}>
      {t(`status.${status}`)}
    </StatusPill>
  )
}
