import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CircleAlertIcon, CopyIcon, EyeIcon, HistoryIcon } from 'lucide-react'
import { Field } from '@/components/admin/detail-panel'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { payoutsApi } from '@/features/payouts/api/payouts-api'
import { usePayoutError } from '@/features/payouts/hooks/use-payout-actions'
import { maskedAccount } from '@/features/payouts/lib/payouts'
import type { AdminPayout } from '@/features/payouts/types'

/**
 * Nhóm TÀI KHOẢN NHẬN: bank, holder and the masked number. "Hiện đầy đủ" asks first, then calls the audited endpoint
 * once; the number stays in this component only (gone when the panel closes or another request is opened).
 */
export function BankAccountFields({ payout }: { payout: AdminPayout }) {
  const { t } = useTranslation('payouts')
  const describe = usePayoutError()
  const [confirming, setConfirming] = useState(false)
  const reveal = useMutation({ mutationFn: () => payoutsApi.bankAccount(payout.id), onSettled: () => setConfirming(false) })
  const account = reveal.data
  const error = reveal.error ? describe(reveal.error, 'bankAccount').text : null

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('bank.copied'))
    } catch {
      toast.error(t('bank.copyFailed'))
    }
  }

  return (
    <>
      <dl>
        <Field label={t('detail.bank')}>{`${payout.bank.code} · ${account?.bankName ?? payout.bank.name}`}</Field>
        <Field label={t('detail.accountName')}>{account?.accountName ?? payout.bank.accountName ?? '—'}</Field>
        <Field label={t('detail.accountNumber')}>
          {account ? (
            <span className="flex items-center gap-2">
              <span className="text-body-lg font-semibold tabular-nums" data-testid="account-number">
                {account.accountNumber}
              </span>
              <Button variant="secondary" size="icon-sm" aria-label={t('bank.copy')} onClick={() => void copy(account.accountNumber)}>
                <CopyIcon />
              </Button>
            </span>
          ) : (
            <span className="flex flex-wrap items-center gap-x-2">
              <span className="tabular-nums">{maskedAccount(payout.bank.last4)}</span>
              <Button variant="link" size="sm" className="h-auto px-1 py-0" onClick={() => setConfirming(true)} loading={reveal.isPending}>
                {!reveal.isPending && <EyeIcon aria-hidden />}
                {t('bank.reveal')}
              </Button>
            </span>
          )}
        </Field>
      </dl>
      {account && (
        <p className="flex items-center gap-2 text-label-sm text-warning" role="status">
          <HistoryIcon className="size-4 shrink-0" aria-hidden />
          {t('bank.audited')}
        </p>
      )}
      {error && (
        <p className="flex items-center gap-2 text-body-sm text-destructive-text" role="alert">
          <CircleAlertIcon className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title={t('bank.confirmTitle')}
        confirmLabel={t('bank.confirm')}
        loading={reveal.isPending}
        onConfirm={() => reveal.mutate()}
        onClose={() => setConfirming(false)}
      >
        {t('bank.confirmBody')}
      </ConfirmDialog>
    </>
  )
}
