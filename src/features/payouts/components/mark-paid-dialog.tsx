import { useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { PAYOUT_REFERENCE } from '@/features/payouts/lib/payouts'

type MarkPaidDialogProps = {
  open: boolean
  title: string
  description: ReactNode
  loading: boolean
  /** Server-side error kept in the dialog (reference rejected by billing). */
  error: string | null
  footer?: ReactNode
  onConfirm: (reference: string) => void
  onClose: () => void
}

/** "Đã chi": the bank transfer reference (4–64 of `[A-Za-z0-9._/-]`), like the reason dialog of reject. */
export function MarkPaidDialog({ open, onClose, loading, ...form }: MarkPaidDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && !loading && onClose()}>
      <AlertDialogContent
        onOpenAutoFocus={(e) => {
          // Straight into the reference instead of the Cancel button.
          e.preventDefault()
          inputRef.current?.focus()
        }}
      >
        {/* The content unmounts when closed, so every opening starts with an empty field. */}
        <MarkPaidForm {...form} loading={loading} inputRef={inputRef} />
      </AlertDialogContent>
    </AlertDialog>
  )
}

function MarkPaidForm({
  title,
  description,
  loading,
  error,
  footer,
  onConfirm,
  inputRef,
}: Omit<MarkPaidDialogProps, 'open' | 'onClose'> & { inputRef: RefObject<HTMLInputElement | null> }) {
  const { t } = useTranslation('payouts')
  const { t: tc } = useTranslation()
  const [reference, setReference] = useState('')
  const [invalid, setInvalid] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = reference.trim()
    if (!PAYOUT_REFERENCE.test(value)) {
      setInvalid(true)
      inputRef.current?.focus()
      return
    }
    onConfirm(value)
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <TextField
        ref={inputRef}
        label={t('markPaid.reference')}
        hint={t('markPaid.hint')}
        error={(invalid ? t('markPaid.invalid') : error) ?? undefined}
        value={reference}
        maxLength={80}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setReference(e.target.value)
          setInvalid(false)
        }}
      />
      {footer}
      <AlertDialogFooter>
        <AlertDialogCancel variant="ghost" disabled={loading}>
          {tc('actions.cancel')}
        </AlertDialogCancel>
        <Button type="submit" loading={loading}>
          {t('markPaid.confirm')}
        </Button>
      </AlertDialogFooter>
    </form>
  )
}
