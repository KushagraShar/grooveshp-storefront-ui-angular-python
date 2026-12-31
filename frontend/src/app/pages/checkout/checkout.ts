import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { usePaymentReturnNotice } from '@app/composables/use-payment-return-notice';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-checkout-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class CheckoutPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('checkout', this.tenantStore.schemaName()));

  constructor() {
    usePaymentReturnNotice();
  }
}
