import type { PillTone } from '@/components/admin/status-pill'
import type { ApplicationStatus } from '@/features/applications/types'

/** Badge tone per status; the label is always text too (colour is never the only cue). */
export const STATUS_BADGE: Record<ApplicationStatus, PillTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'destructive',
  CANCELLED: 'neutral',
}
