import { useTranslation } from 'react-i18next'
import { StatusPill } from '@/components/admin/status-pill'
import { STATUS_BADGE } from '@/features/applications/lib/status'
import type { ApplicationStatus } from '@/features/applications/types'

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useTranslation('applications')

  return (
    <StatusPill tone={STATUS_BADGE[status]} data-status={status}>
      {t(`status.${status}`)}
    </StatusPill>
  )
}
