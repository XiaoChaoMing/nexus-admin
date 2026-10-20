import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ArrowUpRightIcon, CircleCheckIcon, CircleXIcon, HistoryIcon } from 'lucide-react'
import { Banner } from '@/components/admin/banner'
import { DetailError, DetailPanel, DetailSkeleton, Field, Section } from '@/components/admin/detail-panel'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { isApiError } from '@/lib/api-error'
import { formatTimeDate } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { AdminActionDialog } from '@/features/admin-actions/components/admin-action-dialog'
import { ChannelAvatar } from '@/features/channels/components/channel-status-badge'
import { UserHandle } from '@/features/users/components/user-handle'
import { BankAccountFields } from '@/features/payouts/components/bank-account'
import { PayoutStatusBadge } from '@/features/payouts/components/payout-status-badge'
import { usePayoutActions } from '@/features/payouts/hooks/use-payout-actions'
import { usePayout } from '@/features/payouts/hooks/use-payouts'
import { bankShort, isUnderfunded } from '@/features/payouts/lib/payouts'
import type { AdminPayout } from '@/features/payouts/types'

function AuditNote() {
  const { t } = useTranslation('payouts')

  return (
    <span className="flex items-center gap-2 text-label-sm text-muted-foreground">
      <HistoryIcon className="size-4 shrink-0" aria-hidden />
      {t('dialog.audit')}
    </span>
  )
}

/** "Đã chi trả bởi @admin lúc 21:05, 16/10/2026" / "Bị từ chối bởi @admin lúc … · Lý do: …". */
function Decision({ payout }: { payout: AdminPayout }) {
  const { t } = useTranslation('payouts')
  const approved = payout.status === 'APPROVED'
  const Icon = approved ? CircleCheckIcon : CircleXIcon
  const by = payout.reviewedBy ? <UserHandle id={payout.reviewedBy.id} /> : '—'

  return (
    <div data-testid="payout-decision" className="flex items-start gap-2.5 rounded-lg bg-background px-3.5 py-3 text-body-sm text-foreground">
      <Icon className={cn('mt-0.5 size-4.5 shrink-0', approved ? 'text-success' : 'text-destructive')} aria-hidden />
      <p className="min-w-0">
        {approved ? t('decision.approvedBy') : t('decision.rejectedBy')} {by}
        {payout.reviewedAt && ` ${t('decision.at', { time: formatTimeDate(payout.reviewedAt) })}`}
        {!approved && payout.rejectReason && ` · ${t('decision.reason', { reason: payout.rejectReason })}`}
      </p>
    </div>
  )
}

function PayoutBody({ payout }: { payout: AdminPayout }) {
  const { t } = useTranslation('payouts')
  const actions = usePayoutActions(payout)
  const open = payout.status === 'REQUESTED'
  const underfunded = isUnderfunded(payout)
  const amount = formatMoney(payout.amount)
  const name = payout.channel.displayName

  return (
    <>
      <Section title={t('detail.channel')}>
        <div className="flex items-center gap-2.5 py-1">
          <ChannelAvatar name={name} url={payout.channel.avatarUrl} size="size-10" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-headline-sm text-foreground">{name}</span>
            <span className="truncate text-body-sm text-muted-foreground">@{payout.channel.handle}</span>
          </div>
          <Link to={`/channels/${encodeURIComponent(payout.channel.id)}`} className="inline-flex items-center gap-1 text-body-md font-medium text-primary hover:underline">
            {t('detail.viewChannel')}
            <ArrowUpRightIcon className="size-4" aria-hidden />
          </Link>
        </div>
        <dl>
          <Field label={t('detail.owner')}>
            <UserHandle id={payout.channel.ownerId} link />
          </Field>
          <Field label={t('detail.code')}>{payout.code}</Field>
        </dl>
      </Section>

      <Section title={t('detail.money')}>
        <dl className="tabular-nums">
          <Field label={t('detail.amount')}>
            <span className="font-semibold">{amount}</span>
          </Field>
          <Field label={t('detail.balance')}>
            <span className={cn(underfunded && 'font-semibold text-destructive')} data-testid="payout-balance">
              {formatMoney(payout.balance)}
            </span>
          </Field>
          <Field label={open ? t('detail.availableAfter') : t('detail.available')}>
            <span className={cn(payout.available.amount < 0 && 'text-destructive')}>{formatMoney(payout.available)}</span>
          </Field>
        </dl>
        {underfunded && (
          <Banner tone="warning" testId="underfunded-banner">
            {t('detail.underfunded')}
          </Banner>
        )}
      </Section>

      <Section title={t('detail.account')}>
        <BankAccountFields payout={payout} />
      </Section>

      {open ? (
        <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
          <Button variant="secondary" onClick={() => actions.open('reject')}>
            {t('reject.action')}
          </Button>
          <Button onClick={() => actions.open('approve')}>{t('approve.action')}</Button>
        </div>
      ) : (
        <Decision payout={payout} />
      )}

      <ConfirmDialog
        open={actions.dialog === 'approve'}
        title={t('approve.title', { amount, name })}
        confirmLabel={t('approve.confirm')}
        loading={actions.approving}
        onConfirm={actions.approve}
        onClose={actions.close}
      >
        <span className="flex flex-col gap-3">
          <span>{t('approve.body', { bank: bankShort(payout.bank), amount })}</span>
          {underfunded && <span className="text-warning">{t('approve.underfunded', { balance: formatMoney(payout.balance) })}</span>}
          <AuditNote />
        </span>
      </ConfirmDialog>
      <AdminActionDialog
        open={actions.dialog === 'reject'}
        title={t('reject.title', { amount, name })}
        description={t('reject.body')}
        confirmLabel={t('reject.confirm')}
        loading={actions.rejecting}
        error={actions.dialogError}
        footer={<AuditNote />}
        onConfirm={actions.reject}
        onClose={actions.close}
      />
    </>
  )
}

/** Rút tiền — panel 420px (brief GĐ6 A2): channel, amounts, receiving account, approve / reject or the decision. */
export function PayoutDetailPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation('payouts')
  const { data: payout, isPending, error, refetch } = usePayout(id)

  let body
  if (isPending) body = <DetailSkeleton />
  else if (error || !payout) {
    const notFound = isApiError(error) && error.status === 404
    body = <DetailError message={notFound ? t('detail.notFound') : t('detail.loadError')} onRetry={notFound ? undefined : () => void refetch()} />
  } else body = <PayoutBody payout={payout} />

  const heading = payout ? (
    <span className="flex min-w-0 items-center gap-2.5">
      <PayoutStatusBadge status={payout.status} />
      <span className="truncate text-body-sm font-normal text-muted-foreground">{t('detail.requestedAt', { time: formatTimeDate(payout.createdAt) })}</span>
    </span>
  ) : (
    t('detail.label')
  )

  return (
    <DetailPanel label={t('detail.label')} heading={heading} testId="payout-detail" onClose={onClose}>
      {body}
    </DetailPanel>
  )
}
