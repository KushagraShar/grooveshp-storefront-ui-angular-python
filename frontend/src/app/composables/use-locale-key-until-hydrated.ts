import { computed, signal } from '@angular/core';
import { useI18n } from '@core/i18n';

/**
 * The `key` of one lazily hydrated part with texts: the page's language until
 * the part is live, then that one for good.
 *
 * A part the browser has not hydrated keeps the server's markup, in the language
 * the page had then; a new key draws it anew.
 * focus or what was typed in it. Pass `onPartHydrated` to the part's `@hydrated`,
 * which also answers for a part first drawn in the browser.
 */
export function useLocaleKeyUntilHydrated() {
  const { locale } = useI18n();
  const hydratedIn = signal<string | undefined>(undefined);

  return {
    partKey: computed(() => hydratedIn() ?? locale()),
    onPartHydrated: () => {
      hydratedIn.update((current) => current ?? locale());
    },
  };
}
