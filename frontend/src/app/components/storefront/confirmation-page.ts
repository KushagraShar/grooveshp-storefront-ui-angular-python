import { Component, computed, signal } from '@angular/core';
import { useHead } from '@core/head';
import { useMounted } from '@core/lifecycle';
import { UiSuspense } from '@core/suspense';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';
import { MESSAGES } from './confirmation-page.i18n';
import { StorefrontFramedPage } from './framed-page';

/**
 * The order confirmation, in every design: the design's own
 * (`resolvePage('checkout-success')`), and below it the store's sections of
 * `checkout-success` (`Storefront/FramedPage`).
 *
 * The browser alone draws the page: the order is in this tab's storage, which a
 * server render cannot read (`utils/checkout-arrival.ts`). So the server
 * keeps the sections' place, and they come once the order is on the screen,
 * never above it.
 */
@Component({
  selector: 'app-storefront-confirmation-page',
  imports: [StorefrontFramedPage, UiDynamic, UiSlot, UiSuspense],
  host: { 'data-host': '' },
  templateUrl: './confirmation-page.html',
})
export class StorefrontConfirmationPage {
  protected readonly mounted = useMounted();
  private readonly i18n = useStoreI18n('components/Storefront/ConfirmationPage', MESSAGES);
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('checkout-success', this.tenantStore.schemaName()));
  protected readonly drawn = signal(false);

  constructor() {
    // The order-confirmation page sets its document title once here, for every
    // design, so no design's body can leave the tab at the store name alone.
    useHead({ title: () => this.i18n.t('title') });
  }
}
