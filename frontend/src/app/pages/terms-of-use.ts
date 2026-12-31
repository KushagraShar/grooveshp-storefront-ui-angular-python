import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-terms-of-use-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ route: 'terms-of-use' }" /> `,
})
export class TermsOfUsePage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('legal', this.tenantStore.schemaName()));
}
