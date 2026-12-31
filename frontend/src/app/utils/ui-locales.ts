import type { Locale } from '@ui/locale-select/locale-select';
import { LOCALE_PROPERTIES, SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';

/**
 * The locales listed in `SUPPORTED_LOCALES` (`i18n/locales.ts`) among
 * `codes`, in the shape `UiLocaleSelect` takes.
 *
 * Each carries the language's own name (`LOCALE_PROPERTIES`), which the
 * language switchers show.
 */
export function toUiLocales(codes: readonly string[]): (Locale & { code: SupportedLocale })[] {
  return codes
    .filter((code): code is SupportedLocale => (SUPPORTED_LOCALES as readonly string[]).includes(code))
    .map((code) => {
      const { name, dir } = LOCALE_PROPERTIES[code];
      return { code, name, dir };
    });
}
