import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export type PillTone = 'warning' | 'success' | 'destructive' | 'cyan' | 'neutral'

const TONE: Record<PillTone, string> = {
  warning: 'bg-warning/15 text-warning',
  success: 'bg-success/15 text-success',
  destructive: 'bg-destructive/15 text-destructive-text',
  cyan: 'bg-cyan/15 text-cyan',
  neutral: 'bg-muted-foreground/15 text-muted-foreground',
}

/** GĐ6 status badges (Badge/Payout Status, Badge/Order Status): coloured text on a 15% fill, 4px radius, always text. */
export function StatusPill({ tone, className, ...props }: ComponentProps<'span'> & { tone: PillTone }) {
  return <span className={cn('inline-flex w-fit shrink-0 items-center rounded-sm px-2 py-0.5 text-label-sm font-medium whitespace-nowrap', TONE[tone], className)} {...props} />
}
