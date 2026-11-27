import type { LucideIcon } from 'lucide-react'
import {
  CakeIcon,
  CarIcon,
  CastleIcon,
  CrownIcon,
  DiamondIcon,
  FlameIcon,
  Flower2Icon,
  GiftIcon,
  HeartIcon,
  PartyPopperIcon,
  RocketIcon,
  StarIcon,
  TrophyIcon,
} from 'lucide-react'
import { GIFT_ICONS, type GiftIcon as GiftIconKey } from '@/features/gift-items/types'

/** Fixed icon set of gift items (no uploads, Working Plan A4); lucide has no clapping hands, so `clap` is a party popper. */
export const GIFT_ICON_COMPONENTS: Record<GiftIconKey, LucideIcon> = {
  heart: HeartIcon,
  rose: Flower2Icon,
  star: StarIcon,
  fire: FlameIcon,
  clap: PartyPopperIcon,
  cake: CakeIcon,
  diamond: DiamondIcon,
  crown: CrownIcon,
  trophy: TrophyIcon,
  rocket: RocketIcon,
  car: CarIcon,
  castle: CastleIcon,
}

export function isGiftIcon(key: string): key is GiftIconKey {
  return (GIFT_ICONS as readonly string[]).includes(key)
}

/** Icon of a stored key; an unknown key (newer billing) gets a plain gift box instead of breaking the row. */
export function giftIconOf(key: string): LucideIcon {
  return isGiftIcon(key) ? GIFT_ICON_COMPONENTS[key] : GiftIcon
}
