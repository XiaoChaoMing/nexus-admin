import { useCallback, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useMessage } from '@/i18n/messages'
import { payoutsApi } from '@/features/payouts/api/payouts-api'
import { payoutKeys } from '@/features/payouts/hooks/use-payouts'
import { describePayoutError, type PayoutAction, type PayoutOperation } from '@/features/payouts/lib/payouts'
import type { AdminPayout } from '@/features/payouts/types'

export type PayoutDialog = PayoutAction | null

/** Translated `describePayoutError`. */
export function usePayoutError() {
  const msg = useMessage()

  return useCallback(
    (err: unknown, op: PayoutOperation) => {
      const described = describePayoutError(err, op)
      return { text: msg(described.key, described.values) ?? '', field: described.field, stale: described.stale }
    },
    [msg],
  )
}

/**
 * Approve / reject / mark paid / mark failed with the screen rules (brief GĐ6 A2): success → toast + reload queue,
 * panel and badge; status changed meanwhile (409) or provider down (503) → close, toast, reload; reason or reference
 * problems stay in the dialog.
 * Unlike GĐ5 actions billing answers 200 with the new state, so no settle delays are needed.
 */
export function usePayoutActions(payout: AdminPayout | undefined) {
  const { t } = useTranslation('payouts')
  const queryClient = useQueryClient()
  const describe = usePayoutError()
  const [dialog, setDialog] = useState<PayoutDialog>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: payoutKeys.all })
    // The decision lands in the audit log too.
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] })
  }

  const done = (updated: AdminPayout, message: string) => {
    queryClient.setQueryData(payoutKeys.detail(updated.id), updated)
    setDialog(null)
    refresh()
    toast.success(message)
  }

  const fail = (err: unknown, op: PayoutOperation) => {
    const { text, field } = describe(err, op)
    if (field) {
      setDialogError(text)
      return
    }
    setDialog(null)
    refresh()
    toast.error(text)
  }

  const approve = useMutation({
    mutationFn: (id: string) => payoutsApi.approve(id),
    onSuccess: (updated) => done(updated, t('approve.success')),
    onError: (err) => fail(err, 'approve'),
  })

  const reject = useMutation({
    mutationFn: (vars: { id: string; reason: string }) => payoutsApi.reject(vars.id, vars.reason),
    onSuccess: (updated) => done(updated, t('reject.success')),
    onError: (err) => fail(err, 'reject'),
  })

  const markPaid = useMutation({
    mutationFn: (vars: { id: string; reference: string }) => payoutsApi.markPaid(vars.id, vars.reference),
    onSuccess: (updated) => done(updated, t('markPaid.success')),
    onError: (err) => fail(err, 'markPaid'),
  })

  const markFailed = useMutation({
    mutationFn: (vars: { id: string; reason: string }) => payoutsApi.markFailed(vars.id, vars.reason),
    onSuccess: (updated) => done(updated, t('markFailed.success')),
    onError: (err) => fail(err, 'markFailed'),
  })

  return {
    dialog,
    open: (kind: PayoutDialog) => {
      setDialogError(null)
      setDialog(kind)
    },
    close: () => setDialog(null),
    dialogError,
    approve: () => payout && approve.mutate(payout.id),
    approving: approve.isPending,
    reject: (reason: string) => {
      if (!payout) return
      setDialogError(null)
      reject.mutate({ id: payout.id, reason })
    },
    rejecting: reject.isPending,
    markPaid: (reference: string) => {
      if (!payout) return
      setDialogError(null)
      markPaid.mutate({ id: payout.id, reference })
    },
    markingPaid: markPaid.isPending,
    markFailed: (reason: string) => {
      if (!payout) return
      setDialogError(null)
      markFailed.mutate({ id: payout.id, reason })
    },
    markingFailed: markFailed.isPending,
  }
}
