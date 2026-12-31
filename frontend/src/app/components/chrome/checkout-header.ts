import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { Anchor } from '@app/components/anchor';
import { TenantLogo } from '@app/components/tenant/logo';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './checkout-header.i18n';

/**
 * The checkout's header: the way back to the cart, the store's logo and
 * the reassurance that the page is secure — nothing that would lead the
 * shopper out of the checkout.
 *
 * Three equal outer columns keep the logo centred whatever the two
 * sides hold. On a phone the back link shortens to "Cart" and the
 * reassurance to its lock icon, which keeps its name for screen readers.
 */
@Component({
  selector: 'app-chrome-checkout-header',
  imports: [Anchor, TenantLogo, UiAttrs, UiButton, UiContainer, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './checkout-header.html',
})
export class ChromeCheckoutHeader {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Chrome/CheckoutHeader', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly tenantStore = useTenantStore();
  protected readonly appTitle = computed(() => this.tenantStore.storeName() || '');
}
