import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-gift-cards-success-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ message: 'gift-cards-success' }" /> `,
})
export class GiftCardsSuccessPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('message-page', this.tenantStore.schemaName()));
}
