import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-withdrawal-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ pageType: 'withdrawal' }" /> `,
})
export class WithdrawalPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('template-page', this.tenantStore.schemaName()));
}
