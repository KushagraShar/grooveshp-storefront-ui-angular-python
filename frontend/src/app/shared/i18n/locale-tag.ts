import { DEFAULT_LOCALE } from '@app/i18n/locales';

/**
 * The language a locale tag names, in the two-letter form
 * `SUPPORTED_LOCALES` / `Tenant.available_locales` use.
 *
 * Accepts every shape the head and the sitemap emit — an `hreflang`
 * (`en`, `en-US`, `x-default`) and an Open Graph locale (`en_US`).
 * `x-default` resolves to the default locale: it points at the
 * default-locale URL, which every tenant serves.
 *
 * Read by the head gate (app/utils/seo-head.ts); the backend's sitemap
 * gates its own locales (backend/app/seo/listed_locales.py).
 */
export function languageOfLocaleTag(tag: string | undefined): string {
  const normalized = (tag ?? '').trim().toLowerCase();
  if (!normalized || normalized === 'x-default') return DEFAULT_LOCALE;
  return normalized.split(/[-_]/)[0] || DEFAULT_LOCALE;
}
