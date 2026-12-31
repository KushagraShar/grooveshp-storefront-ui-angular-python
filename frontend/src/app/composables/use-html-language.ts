import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useHead } from '@core/head';

/**
 * The document's `<html lang dir>`: the locale's full BCP-47 `language`
 * (e.g. `el-GR`, so screen readers and search engines get region-specific
 * pronunciation hints) and its writing direction, both from
 * `LOCALE_PROPERTIES` (`i18n/locales.ts`). `setupPageHeader` sets it for
 * every page and `error.ts`, which renders outside `app.ts`, for the
 * error page: a document needs both, whichever of the two draws it.
 */
export function useHtmlLanguage() {
  const { $i18n } = useApp();

  const lang = computed(() => $i18n.localeProperties().language);
  const dir = computed(() => $i18n.localeProperties().dir);

  useHead({ htmlAttrs: { lang, dir } });
}
