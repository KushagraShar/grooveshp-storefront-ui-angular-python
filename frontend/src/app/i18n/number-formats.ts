import type { SupportedLocale } from './locales';

const FORMATS = {
  currency: { style: 'currency', currency: 'EUR', notation: 'standard' },
  decimal: { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 },
  percent: { style: 'percent', useGrouping: false },
  weight: { style: 'unit', unit: 'kilogram', maximumFractionDigits: 1 },
} as const satisfies Record<string, Intl.NumberFormatOptions>;

/** The number formats `n(value, 'currency')` names. */
export const NUMBER_FORMATS: Record<SupportedLocale, typeof FORMATS> = { el: FORMATS, en: FORMATS };
