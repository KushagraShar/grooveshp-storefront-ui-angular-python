/**
 * Supported locales for the application.
 * This is used across both client and server contexts.
 */
// Platform-wide: i18n routes are generated at BUILD time, so every
// locale here exists as a route for every tenant. Whether a locale is
// REACHABLE is per-tenant — see `Tenant.available_locales` in the
// Django API and the `locale-availability` route middleware, which
// 404s a prefix the current tenant does not list.
export const SUPPORTED_LOCALES = ['el', 'en'] as const

export type SupportedLocale = typeof SUPPORTED_LOCALES[number]

export const DEFAULT_LOCALE: SupportedLocale = 'el'

/**
 * What each locale is besides its texts: its own name (what the language
 * switchers show), its BCP 47 language (`<html lang>`, hreflang), its
 * writing direction and its flag. `core/i18n.ts` and `toUiLocales`
 * (`app/utils/ui-locales.ts`) read it, so a name is written once.
 */
export const LOCALE_PROPERTIES: Record<SupportedLocale, {
  name: string
  language: string
  dir: 'ltr' | 'rtl'
  flag: string
}> = {
  el: { name: 'Ελληνικά', language: 'el-GR', dir: 'ltr', flag: '🇬🇷' },
  en: { name: 'English', language: 'en-US', dir: 'ltr', flag: '🇬🇧' },
}

/**
 * The folder of the global locale files, which `LOCALE_FILES` names them
 * in.
 */
export const LOCALE_FILES_DIR = 'i18n/locales'

/**
 * The global locale files of each locale, relative to `LOCALE_FILES_DIR`,
 * in the order they are merged. The texts the text catalogue offers for
 * editing are theirs.
 */
export const LOCALE_FILES: Record<SupportedLocale, readonly string[]> = {
  el: [
    'el-GR.json',
    'auth/el-GR.json',
    'breadcrumb/el-GR.json',
    'checkout/el-GR.json',
    'cookies/el-GR.json',
    'validation/el-GR.json',
  ],
  en: [
    'en-US.json',
    'auth/en-US.json',
    'breadcrumb/en-US.json',
    'checkout/en-US.json',
    'cookies/en-US.json',
    'validation/en-US.json',
  ],
}
