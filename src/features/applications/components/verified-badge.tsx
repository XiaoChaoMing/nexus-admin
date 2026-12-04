import { useTranslation } from 'react-i18next'
import { BadgeCheckIcon, CircleDashedIcon } from 'lucide-react'
import { StatusPill } from '@/components/admin/status-pill'

/** Verified is the normal case and stays quiet; an unverified email is the one to notice. */
export function VerifiedBadge({ verified }: { verified: boolean }) {
  const { t } = useTranslation('applications')

  return verified ? (
    <StatusPill tone="quiet">
      <BadgeCheckIcon className="text-success" aria-hidden />
      {t('verified')}
    </StatusPill>
  ) : (
    <StatusPill tone="warning">
      <CircleDashedIcon aria-hidden />
      {t('unverified')}
    </StatusPill>
  )
}
