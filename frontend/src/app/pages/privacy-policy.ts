import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-privacy-policy-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ route: 'privacy-policy' }" /> `,
})
export class PrivacyPolicyPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('legal', this.tenantStore.schemaName()));
}
