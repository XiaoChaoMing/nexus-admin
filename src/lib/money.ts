import { currentLocale } from '@/i18n'

/** `Money` of billing-svc (TSD GĐ6 §5.1): whole đồng, currency always VND. */
export type Money = { amount: number; currency: string }

/** "100.000 ₫" in Vietnamese ("₫100,000" in English); negative balances keep their sign ("-70.000 ₫"). */
export function formatMoney(money: Money | number, locale = currentLocale()): string {
  const { amount, currency } = typeof money === 'number' ? { amount: money, currency: 'VND' } : money

  return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'VND', maximumFractionDigits: 0 }).format(amount)
}
