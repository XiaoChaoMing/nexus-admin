import type { LucideIcon } from 'lucide-react'
import { BanknoteIcon, ClipboardCheckIcon, FileCheck2Icon, FlagIcon, GiftIcon, RadioTowerIcon, ScrollTextIcon, TvIcon, UsersIcon } from 'lucide-react'

export type NavItem = {
  to: string
  /** common:nav.* key */
  label: 'nav.creatorApplications' | 'nav.reports' | 'nav.users' | 'nav.channels' | 'nav.streams' | 'nav.auditLog' | 'nav.payouts' | 'nav.paymentReview' | 'nav.giftItems'
  icon: LucideIcon
  /** Count beside the label (polled every 30 s): OPEN reports, or payout requests waiting for review. */
  badge?: 'openReports' | 'pendingPayouts'
}

export type NavGroup = {
  /** common:nav.* key of the group heading; the first group has none. */
  heading?: 'nav.billingGroup'
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { to: '/creator-applications', label: 'nav.creatorApplications', icon: FileCheck2Icon },
      { to: '/reports', label: 'nav.reports', icon: FlagIcon, badge: 'openReports' },
      { to: '/users', label: 'nav.users', icon: UsersIcon },
      { to: '/channels', label: 'nav.channels', icon: TvIcon },
      { to: '/streams', label: 'nav.streams', icon: RadioTowerIcon },
      { to: '/audit-log', label: 'nav.auditLog', icon: ScrollTextIcon },
    ],
  },
  {
    // Brief GĐ6 A1: THANH TOÁN after a divider.
    heading: 'nav.billingGroup',
    items: [
      { to: '/payouts', label: 'nav.payouts', icon: BanknoteIcon, badge: 'pendingPayouts' },
      { to: '/payments/review', label: 'nav.paymentReview', icon: ClipboardCheckIcon },
      { to: '/gift-items', label: 'nav.giftItems', icon: GiftIcon },
    ],
  },
]

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items)
