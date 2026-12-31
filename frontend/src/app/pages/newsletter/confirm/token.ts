import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

// Reached only from a confirmation email: never indexed, never in the
@Component({
  selector: 'app-newsletter-confirm-token-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ message: 'newsletter-confirm' }" /> `,
})
export class NewsletterConfirmTokenPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('message-page', this.tenantStore.schemaName()));
}
