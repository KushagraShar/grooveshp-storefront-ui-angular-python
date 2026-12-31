import { Component, computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useRouter } from '@core/routing/router';
import { UiDynamic } from '@ui/core/dynamic';
import { useFreshCart } from '@app/composables/use-fresh-cart';
import { usePaymentReturnNotice } from '@app/composables/use-payment-return-notice';
import { useCartStore } from '@app/stores/cart';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-cart-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class CartPage {
  private readonly nuxtApp = useApp();
  private readonly router = useRouter();
  private readonly cartStore = useCartStore();

  // The checkout that sent the shopper here has just read the cart, if it could.
  private readonly sentByCheckout = () => {
    const { redirectedFrom } = this.router.currentRoute();
    return redirectedFrom !== undefined && this.nuxtApp.$routeBaseName(redirectedFrom) === 'checkout';
  };

  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('cart-page', this.tenantStore.schemaName()));

  constructor() {
    useFreshCart({ justRead: () => this.sentByCheckout() && !this.cartStore.readFailed() });
    usePaymentReturnNotice();
  }
}
