import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-feedback-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ pageType: 'feedback' }" /> `,
})
export class FeedbackPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('template-page', this.tenantStore.schemaName()));
}
