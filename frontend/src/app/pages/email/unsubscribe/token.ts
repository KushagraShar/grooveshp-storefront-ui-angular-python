import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

// Reached only from a marketing email: never indexed, never in the
@Component({
  selector: 'app-email-unsubscribe-token-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ message: 'email-unsubscribe' }" /> `,
})
export class EmailUnsubscribeTokenPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('message-page', this.tenantStore.schemaName()));
}
