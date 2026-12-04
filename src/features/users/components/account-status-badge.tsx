import { useTranslation } from 'react-i18next'
import { StatusPill } from '@/components/admin/status-pill'
import { formatDateTime } from '@/lib/format'
import { accountState } from '@/features/users/lib/account-status'
import type { UserStatus } from '@/features/users/types'

/** Badge/Account Status: Hoạt động (quiet) · Đã khóa tới … / Khóa vĩnh viễn (red) · Đã xóa (neutral). */
export function AccountStatusBadge({ status, lockedUntil }: { status: UserStatus; lockedUntil: string | null }) {
  const { t } = useTranslation('users')
  const state = accountState(status, lockedUntil)

  switch (state.kind) {
    case 'ACTIVE':
      return (
        <StatusPill tone="quiet" data-status="ACTIVE">
          {t('status.ACTIVE')}
        </StatusPill>
      )
    case 'DELETED':
      return (
        <StatusPill tone="neutral" data-status="DELETED">
          {t('status.DELETED')}
        </StatusPill>
      )
    case 'LOCKED':
      return (
        <StatusPill tone="destructive" data-status="LOCKED">
          {state.until ? t('status.lockedUntil', { time: formatDateTime(state.until) }) : t('status.lockedForever')}
        </StatusPill>
      )
  }
}
