import { useTranslation } from 'react-i18next'
import { CheckIcon, InfoIcon, XIcon } from 'lucide-react'
import { DetailError, DetailPanel, DetailSkeleton, Field, Section } from '@/components/admin/detail-panel'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Separator } from '@/components/ui/separator'
import { isApiError } from '@/lib/api-error'
import { formatCalendarDate, formatDateTime } from '@/lib/format'
import { useSessionStore } from '@/features/session/session-store'
import { RejectDialog } from '@/features/applications/components/reject-dialog'
import { StatusBadge } from '@/features/applications/components/status-badge'
import { VerifiedBadge } from '@/features/applications/components/verified-badge'
import { useApplication } from '@/features/applications/hooks/use-applications'
import { useDecisions } from '@/features/applications/hooks/use-decisions'
import type { AdminApplication } from '@/features/applications/types'

function ApplicationBody({ app }: { app: AdminApplication }) {
  const { t } = useTranslation(['applications', 'common'])
  const myId = useSessionStore((s) => s.me?.user.id)
  const decisions = useDecisions(app)
  const own = app.user.id === myId
  const pending = app.status === 'PENDING'

  return (
    <>
      <div className="flex items-center gap-2">
        <StatusBadge status={app.status} />
        <span className="text-body-sm text-muted-foreground">
          {t('detail.submittedAt')}: <time dateTime={app.createdAt}>{formatDateTime(app.createdAt)}</time>
        </span>
      </div>

      <Section title={t('detail.account')}>
        <dl>
          <Field label={t('detail.username')}>@{app.user.username}</Field>
          <Field label={t('detail.displayName')}>{app.user.displayName}</Field>
          <Field label={t('detail.email')}>
            <span className="flex flex-wrap items-center gap-2">
              <span className="break-all">{app.user.email}</span>
              <VerifiedBadge verified={app.user.emailVerified} />
            </span>
          </Field>
          <Field label={t('detail.accountCreatedAt')}>{formatDateTime(app.user.createdAt)}</Field>
        </dl>
      </Section>

      <Separator />

      <Section title={t('detail.application')}>
        <dl>
          <Field label={t('detail.legalName')}>{app.legalName}</Field>
          <Field label={t('detail.birthDate')}>
            {t('detail.birthDateWithAge', { date: formatCalendarDate(app.birthDate), age: t('age', { count: app.age }) })}
          </Field>
          <Field label={t('detail.note')}>
            {app.note ? <span className="whitespace-pre-wrap">{app.note}</span> : <span className="text-subtle-foreground">{t('detail.noNote')}</span>}
          </Field>
          {app.reviewedAt && <Field label={t('detail.reviewedAt')}>{formatDateTime(app.reviewedAt)}</Field>}
          {app.rejectReason && (
            <Field label={t('detail.rejectReason')}>
              <span className="whitespace-pre-wrap">{app.rejectReason}</span>
            </Field>
          )}
        </dl>
      </Section>

      {pending && own && (
        <p className="flex gap-2 rounded-control border border-warning/50 bg-warning/10 px-3 py-2 text-body-sm text-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          {t('detail.ownApplication')}
        </p>
      )}
      {!pending && <p className="text-body-sm text-subtle-foreground">{t('detail.decided')}</p>}

      {pending && (
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => decisions.open('approve')}>
            <CheckIcon aria-hidden />
            {t('approve.action')}
          </Button>
          <Button className="flex-1" variant="live" onClick={() => decisions.open('reject')}>
            <XIcon aria-hidden />
            {t('reject.action')}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={decisions.dialog === 'approve'}
        title={t('approve.title', { username: app.user.username })}
        confirmLabel={t('approve.confirm')}
        loading={decisions.approving}
        onConfirm={decisions.confirmApprove}
        onClose={decisions.close}
      >
        {t('approve.body', { username: app.user.username })}
      </ConfirmDialog>
      <RejectDialog
        open={decisions.dialog === 'reject'}
        username={app.user.username}
        loading={decisions.rejecting}
        error={decisions.rejectError}
        onConfirm={decisions.confirmReject}
        onClose={decisions.close}
      />
    </>
  )
}

type ApplicationDetailProps = {
  id: string
  onClose: () => void
}

/** Detail of one application (GET /v1/admin/creator-applications/{id}) with Duyệt / Từ chối. */
export function ApplicationDetail({ id, onClose }: ApplicationDetailProps) {
  const { t } = useTranslation('applications')
  const { data: app, isPending, error, refetch } = useApplication(id)

  let body
  if (isPending) body = <DetailSkeleton />
  else if (error || !app) {
    const notFound = isApiError(error) && error.status === 404
    body = <DetailError message={notFound ? t('detail.notFound') : t('detail.loadError')} onRetry={notFound ? undefined : () => void refetch()} />
  } else body = <ApplicationBody app={app} />

  return (
    <DetailPanel label={t('detail.label')} heading={app ? `@${app.user.username}` : t('detail.label')} testId="application-detail" onClose={onClose}>
      {body}
    </DetailPanel>
  )
}
