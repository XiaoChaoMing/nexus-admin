import type { ReactNode } from 'react'
import { InfoIcon, TriangleAlertIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Banner/Warning (amber) and Banner/Info (cyan): icon + text on a 15% fill. */
export function Banner({ tone, children, testId }: { tone: 'warning' | 'info'; children: ReactNode; testId?: string }) {
  const Icon = tone === 'warning' ? TriangleAlertIcon : InfoIcon

  return (
    <div
      role={tone === 'warning' ? 'alert' : 'note'}
      data-testid={testId}
      className={cn('flex items-start gap-3 rounded-lg px-4 py-2.5 text-body-sm text-foreground', tone === 'warning' ? 'bg-warning/15' : 'bg-cyan/15')}
    >
      <Icon className={cn('mt-0.5 size-5 shrink-0', tone === 'warning' ? 'text-warning' : 'text-cyan')} aria-hidden />
      <span className="min-w-0">{children}</span>
    </div>
  )
}
