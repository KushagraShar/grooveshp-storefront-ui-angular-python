import { Component, ElementRef, input, signal, viewChild } from '@angular/core';
import { unrefElement } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { nextRender, useMounted } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { CookiePreferences } from '@app/components/cookie/preferences';
import { useCookieConsent, useCookieConsentSync } from '@app/composables/use-cookie-consent';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './cookie-consent.i18n';

/**
 * The cookie banner, one for every design: what the necessary cookies do
 * and that, with consent, third-party statistics and advertising cookies
 * are added; the two answers at equal weight (the same colour, variant and
 * size, HDPA 1/2020 §Γ7) — necessary only, or all — and the way into the
 * choices. The providers, the transfer outside the EU and the withdrawal
 * line open in place from "Providers and transfers", so nothing the
 * visitor was told is dropped, only layered.
 * It stays until the visitor decides. A store with no optional service
 * (`tenantStore.hasOptionalServices`) sets nothing optional, so it asks
 * nothing and draws no banner. The preferences
 * (`CookiePreferences`) open from here and from the footer.
 *
 * Stacked on the bottom dock (`--dock-stack`, `main.css`) like every other
 * fixed bottom element, so it stands above a tab bar. A compact card inset
 * from the edges on a phone; from `lg` a slim bar
 * across the bottom of the page container, the text, the disclosure and
 * the answers on one row. Both side insets keep clear of the corner buttons
 * (a button's width and a gap each side: the accessibility button and the
 * assistant stand on the same dock at the end of the screen), so the bar
 * stays centred.
 */
@Component({
  selector: 'app-chrome-cookie-consent',
  imports: [CookiePreferences, UiAttrs, UiButton, UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './cookie-consent.html',
})
export class ChromeCookieConsent {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  private readonly settingsButton = viewChild('settingsButtonRef', { read: ElementRef<HTMLElement> });
  protected readonly i18n = useStoreI18n('components/Chrome/CookieConsent', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly tenantStore = useTenantStore();
  protected readonly cookieControl = useCookieControl();
  protected readonly cookieConsent = useCookieConsent();
  protected readonly detailsOpen = signal(false);
  protected readonly detailsId = useId();
  private openedHere = false;

  constructor() {
    useCookieConsentSync();
    watch(this.cookieControl.isModalActive, async (open) => {
      if (open) return;
      const returnFocus = this.openedHere;
      this.openedHere = false;
      if (!returnFocus) return;
      await nextRender();
      unrefElement(this.settingsButton)?.focus();
    });
  }

  protected openPreferences() {
    this.openedHere = true;
    this.cookieControl.isModalActive.set(true);
  }
}
