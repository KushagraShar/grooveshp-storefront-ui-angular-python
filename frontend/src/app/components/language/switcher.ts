import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiSelectMenu } from '@ui/select-menu/select-menu';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserLanguage } from '@app/composables/use-user-language';
import { useTenantStore } from '@app/stores/tenant';
import { toUiLocales } from '@app/utils/ui-locales';
import { MESSAGES } from './switcher.i18n';

/**
 * `compact` is the header's form — a ghost control showing the locale
 * code ("EL"); without it the control names the language ("Ελληνικά"),
 * as the footer and the phone menu do.
 *
 * A `ui-select-menu` with a globe, not `ui-locale-select`, which leads
 * with an emoji flag. A flag is the wrong mark for a language
 * — English is not the United States — and Windows ships no flag
 * glyphs, so it rendered as the letters "US". The design draws a globe.
 *
 * Content width rather than the app config's form-field `w-full`: in
 * the header row a full-width control squeezed its neighbours to their
 * icons.
 */
@Component({
  selector: 'app-language-switcher',
  imports: [UiSelectMenu],
  host: { 'data-host': '' },
  templateUrl: './switcher.html',
})
export class LanguageSwitcher {
  readonly compact = input(false, { transform: booleanAttribute });

  readonly languageChanged = output<'el' | 'en'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly i18n = useStoreI18n('components/Language/Switcher', MESSAGES);
  private readonly userLanguage = useUserLanguage();
  private readonly tenantStore = useTenantStore();
  protected readonly currentLocale = signal(this.i18n.locale());

  /**
   * Only the locales this tenant actually serves, as `Locale`
   * objects (`toUiLocales`) — each carries the language's own name.
   *
   * The i18n locale list is platform-wide and fixed at build time, so it
   * includes languages the current store 404s — see
   * `middleware/locale-available.ts`.
   */
  protected readonly tenantLocales = computed(() => toUiLocales(this.tenantStore.availableLocales()));

  /**
   * What the control shows: the locale code ("EL") when compact, else the
   * language's own name.
   */
  private readonly shownLanguage = computed(() => {
    const current = this.tenantLocales().find((entry) => entry.code === this.currentLocale());
    return (this.compact() ? current?.code : current?.name) ?? this.currentLocale();
  });

  /**
   * The control's accessible name: what it shows, then what it does. The
   * shown language is composed here, not interpolated into the translated
   * phrase, so a store's text override of `change_language` cannot drop it,
   * and a screen-reader user who says what they see reaches the control
   * (WCAG 2.5.3). The list format puts the separator the language uses.
   */
  protected readonly accessibleName = computed(() =>
    new Intl.ListFormat(this.i18n.locale(), { type: 'unit', style: 'long' }).format([
      this.shownLanguage(),
      this.i18n.t('change_language'),
    ]),
  );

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
