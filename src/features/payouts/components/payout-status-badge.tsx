import { useTranslation } from 'react-i18next'
import { StatusPill, type PillTone } from '@/components/admin/status-pill'
import type { PayoutStatus } from '@/features/payouts/types'

/** Badge/Payout Status, always with its text: waiting on an admin (amber) · at the provider (cyan) · paid (green) · ended unpaid (red). */
const TONE: Record<PayoutStatus, PillTone> = {
  REQUESTED: 'warning',
  APPROVED: 'warning',
  PROCESSING: 'cyan',
  PAID: 'success',
  REJECTED: 'destructive',
  FAILED: 'destructive',
}

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const { t } = useTranslation('payouts')

  return (
    <StatusPill tone={TONE[status]} data-status={status}>
      {t(`status.${status}`)}
    </StatusPill>
  )
}
