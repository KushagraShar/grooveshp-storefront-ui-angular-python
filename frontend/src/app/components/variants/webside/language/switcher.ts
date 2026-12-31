import { Component, computed, input, output, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiLocaleSelect } from '@ui/locale-select/locale-select';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserLanguage } from '@app/composables/use-user-language';
import { useTenantStore } from '@app/stores/tenant';
import { toUiLocales } from '@app/utils/ui-locales';
import { MESSAGES } from './switcher.i18n';

@Component({
  selector: 'app-webside-language-switcher',
  imports: [UiLocaleSelect],
  host: { 'data-host': '' },
  templateUrl: './switcher.html',
})
export class WebsideLanguageSwitcher {
  readonly languageChanged = output<'el' | 'en'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly i18n = useStoreI18n('components/variants/webside/Language/Switcher', MESSAGES);
  private readonly userLanguage = useUserLanguage();
  private readonly tenantStore = useTenantStore();
  protected readonly currentLocale = signal(this.i18n.locale());

  /**
   * Only the locales this tenant actually serves.
   *
   * `ui-locale-select` takes the library's own `Locale` objects, NOT the
   * ones of `useI18n().locales` — the two shapes are unrelated.
   * `toUiLocales` does the lookup and the narrowing.
   *
   * The i18n locale list is platform-wide and fixed at build time, so it
   * includes languages the current store 404s — see
   * `middleware/locale-available.ts`.
   */
  protected readonly tenantLocales = computed(() => toUiLocales(this.tenantStore.availableLocales()));

  /**
   * The control's accessible name: the language it shows, then what it does.
   * The language is composed here, not interpolated into the translated phrase,
   * so a text override cannot drop it (WCAG 2.5.3). The phrase had no copy at
   * all: the global i18n has no `change_language`, so a multilingual store's
   * switcher was named by the raw key.
   */
  protected readonly accessibleName = computed(() => {
    const shown =
      this.tenantLocales().find((entry) => entry.code === this.currentLocale())?.name ?? this.currentLocale();
    return new Intl.ListFormat(this.i18n.locale(), { type: 'unit', style: 'long' }).format([
      shown,
      this.i18n.t('change_language'),
    ]);
  });

  constructor() {
    // Keep the selector in sync with any external locale change (settings form,
    // login-time syncFromUser, programmatic setLocale elsewhere).
    watch(this.i18n.locale, (newLocale) => {
      if (newLocale !== this.currentLocale()) {
        this.currentLocale.set(newLocale);
      }
    });
    watch(this.currentLocale, async (newLocale) => {
      if (newLocale === this.i18n.locale()) return;
      const ok = await this.userLanguage.setLanguage(newLocale);
      if (ok) {
        this.languageChanged.emit(newLocale);
      } else {
        // revert if the server couldn't persist or the locale isn't supported.
        this.currentLocale.set(this.i18n.locale());
      }
    });
  }
}
