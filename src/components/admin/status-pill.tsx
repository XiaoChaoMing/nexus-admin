import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * warning = waits on an admin · cyan = in progress · success = done · destructive = refused / failed / locked ·
 * neutral = closed without outcome · quiet = the normal state (Hoạt động, Đã xác minh), so only exceptions draw the eye.
 */
export type PillTone = 'warning' | 'success' | 'destructive' | 'cyan' | 'neutral' | 'quiet'

const TONE: Record<PillTone, string> = {
  warning: 'bg-warning/15 text-warning',
  success: 'bg-success/15 text-success',
  destructive: 'bg-destructive/15 text-destructive-text',
  cyan: 'bg-cyan/15 text-cyan',
  neutral: 'bg-muted-foreground/15 text-muted-foreground',
  quiet: 'text-muted-foreground',
}

/** The one status badge of the console: coloured text on a 15% fill, 4px radius, always text (an icon is optional). */
export function StatusPill({ tone, className, ...props }: ComponentProps<'span'> & { tone: PillTone }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-label-sm font-medium whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0',
        TONE[tone],
        className,
      )}
      {...props}
    />
  )
}
