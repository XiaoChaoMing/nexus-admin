import { useId, type Ref } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useIsMutating } from '@tanstack/react-query'
import { CheckIcon, CircleAlertIcon } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { TextField } from '@/components/ui/text-field'
import { useMessage } from '@/i18n/messages'
import { cn } from '@/lib/utils'
import { SAVE_GIFT_ITEM_KEY, useSaveGiftItem } from '@/features/gift-items/hooks/use-gift-items'
import { GIFT_ICON_COMPONENTS } from '@/features/gift-items/lib/gift-icons'
import { fieldErrorKey, GIFT_NAME_MAX, giftItemPatch, giftItemSchema, toFormValues, type GiftItemForm } from '@/features/gift-items/lib/gift-items'
import { GIFT_ICONS, type AdminGiftItem, type GiftItemBody } from '@/features/gift-items/types'

type GiftItemDialogProps = {
  open: boolean
  /** The item to edit; null creates one. */
  item: AdminGiftItem | null
  onClose: () => void
}

/** Tạo / Sửa vật phẩm. The content unmounts when closed, so every opening starts from the item as loaded. */
export function GiftItemDialog({ open, item, onClose }: GiftItemDialogProps) {
  const saving = useIsMutating({ mutationKey: SAVE_GIFT_ITEM_KEY }) > 0

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto" data-testid="gift-item-dialog">
        <GiftItemFormBody item={item} onClose={onClose} />
      </DialogContent>
    </Dialog>
  )
}

function GiftItemFormBody({ item, onClose }: Omit<GiftItemDialogProps, 'open'>) {
  const { t } = useTranslation('giftItems')
  const { t: tc } = useTranslation()
  const msg = useMessage()
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<GiftItemForm, unknown, GiftItemBody>({ resolver: zodResolver(giftItemSchema), defaultValues: toFormValues(item ?? undefined), mode: 'onTouched' })

  const save = useSaveGiftItem({
    onDone: onClose,
    onFieldErrors: (fields) => fields.forEach((f, i) => setError(f, { message: fieldErrorKey(f) }, { shouldFocus: i === 0 })),
  })

  const submit = handleSubmit((values) => {
    if (!item) return save.mutate({ body: values })
    const patch = giftItemPatch(item, values)
    if (Object.keys(patch).length === 0) return onClose()
    save.mutate({ id: item.id, patch })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{item ? t('form.editTitle') : t('form.createTitle')}</DialogTitle>
        <DialogDescription>{t('form.description')}</DialogDescription>
      </DialogHeader>

      <TextField label={t('form.name')} hint={t('form.nameHint', { max: GIFT_NAME_MAX })} error={msg(errors.name?.message)} maxLength={GIFT_NAME_MAX + 20} autoComplete="off" {...register('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t('form.price')} hint={t('form.priceHint')} error={msg(errors.price?.message)} inputMode="numeric" autoComplete="off" {...register('price')} />
        <TextField label={t('form.sortOrder')} hint={t('form.sortOrderHint')} error={msg(errors.sortOrder?.message)} inputMode="numeric" autoComplete="off" {...register('sortOrder')} />
      </div>

      <Controller
        control={control}
        name="icon"
        render={({ field }) => (
          <IconPicker value={field.value} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} error={msg(errors.icon?.message)} />
        )}
      />

      <Controller
        control={control}
        name="active"
        render={({ field }) => <ActiveSwitch checked={field.value} onChange={field.onChange} />}
      />

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" disabled={save.isPending}>
            {tc('actions.cancel')}
          </Button>
        </DialogClose>
        <Button type="submit" loading={save.isPending}>
          {item ? t('form.save') : t('form.create')}
        </Button>
      </DialogFooter>
    </form>
  )
}

type IconPickerProps = { value: string; onChange: (key: string) => void; onBlur: () => void; inputRef: Ref<HTMLInputElement>; error?: string }

/** Radio group of the fixed icon set: arrow keys move, the picked icon gets a check mark besides the primary frame. */
function IconPicker({ value, onChange, onBlur, inputRef, error }: IconPickerProps) {
  const { t } = useTranslation('giftItems')
  const id = useId()
  // Focus (error, Tab) lands on the picked icon, or the first one when none is picked.
  const focusKey = GIFT_ICONS.find((key) => key === value) ?? GIFT_ICONS[0]

  return (
    <fieldset className="flex flex-col gap-1.5" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 text-sm leading-none font-medium">{t('form.icon')}</legend>
      <div className="grid grid-cols-6 gap-2">
        {GIFT_ICONS.map((key) => {
          const Icon = GIFT_ICON_COMPONENTS[key]
          const checked = key === value
          return (
            <label
              key={key}
              title={t(`icon.${key}`)}
              className={cn(
                'relative flex h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:bg-accent hover:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                checked && 'border-primary bg-primary/15 text-primary',
                error && !value && 'border-destructive',
              )}
            >
              <input
                type="radio"
                name={`${id}-icon`}
                value={key}
                checked={checked}
                onChange={() => onChange(key)}
                onBlur={onBlur}
                ref={key === focusKey ? inputRef : undefined}
                aria-invalid={error ? true : undefined}
                className="sr-only"
              />
              <Icon className="size-5" aria-hidden />
              <span className="sr-only">{t(`icon.${key}`)}</span>
              {checked && <CheckIcon className="absolute top-0.5 right-0.5 size-3" aria-hidden />}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1 text-label-sm text-destructive-text">
          <CircleAlertIcon className="size-3.5" aria-hidden />
          {error}
        </p>
      )}
    </fieldset>
  )
}

function ActiveSwitch({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const { t } = useTranslation('giftItems')
  const id = useId()

  return (
    <div className="flex items-start gap-3">
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} className="mt-0.5" />
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>{t('form.active')}</Label>
        <p id={`${id}-hint`} className="text-label-sm text-subtle-foreground">
          {checked ? t('form.activeOn') : t('form.activeOff')}
        </p>
      </div>
    </div>
  )
}
