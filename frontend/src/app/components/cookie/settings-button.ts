import { Component, input } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './settings-button.i18n';

/**
 * The way back into the cookie choices from a page that has no site footer
 * (the checkout, the sign-in pages): the banner promises the choice can be
 * changed or withdrawn from the bottom of every page, and withdrawing must
 * be as easy as giving it. The site footers draw the same entry in their own
 * line; these pages draw this one.
 *
 * A store with no optional service has no choice to change, so it draws
 * nothing, like the banner. Client-only like the footer's: the decision
 * lives in the visitor's cookie, and the cached routes are rendered once for
 * everyone. The caller styles it (`class` lands on the button).
 */
@Component({
  selector: 'app-cookie-settings-button',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './settings-button.html',
})
export class CookieSettingsButton {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Cookie/SettingsButton', MESSAGES);
  protected readonly tenantStore = useTenantStore();
  protected readonly cookieControl = useCookieControl();
}
