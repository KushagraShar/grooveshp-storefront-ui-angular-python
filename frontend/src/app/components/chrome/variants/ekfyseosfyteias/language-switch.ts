import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import { useMounted } from '@core/browser';
import { useI18n, useSwitchLocalePath } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { useUserLanguage } from '@app/composables/use-user-language';
import { useTenantStore } from '@app/stores/tenant';
import { toUiLocales } from '@app/utils/ui-locales';

/**
 * The language switch of the «Εκ φύσεως Φυτειάς» header: a round button
 * per other language the store serves (one, for el + en), showing that
 * language's code and linking to the page the visitor is on, in it.
 *
 * A link, not a menu that navigates in script: it works before hydration
 * and without JavaScript, and crawlers follow it (`hreflang`). A click
 * also saves the choice on a signed-in shopper's account. Its name
 * starts with the visible code followed by the target language's own
 * name ("EN, English", "EL, Ελληνικά"), in that language (`lang`), so
 * WCAG 2.5.3 (Label in Name) holds and a screen reader pronounces it right.
 *
 * The server knows no `#part` of an address and hydration patches no `href`,
 * so the link is first drawn without one and takes it once it has mounted.
 *
 * Only the locales the store serves (`Tenant.available_locales`); a
 * Greek-only store renders nothing.
 */
@Component({
  selector: 'app-chrome-variants-ekfyseosfyteias-language-switch',
  imports: [LinkTo],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './language-switch.html',
})
export class ChromeVariantsEkfyseosfyteiasLanguageSwitch {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly i18n = useI18n();

  private readonly switchLocalePath = useSwitchLocalePath();
  private readonly tenantStore = useTenantStore();
  protected readonly userLanguage = useUserLanguage();
  private readonly mounted = useMounted();

  // `switchLocalePath` answers '' for a route with no page in that language.
  protected readonly others = computed(() =>
    this.tenantStore
      .availableLocales()
      .filter((code) => code !== this.i18n.locale())
      .flatMap((code) => {
        const [entry] = toUiLocales([code]);
        const path = this.switchLocalePath(code);
        const to = this.mounted() ? path : path.split('#')[0];
        return entry && to ? [{ code, name: entry.name, to }] : [];
      }),
  );
}
