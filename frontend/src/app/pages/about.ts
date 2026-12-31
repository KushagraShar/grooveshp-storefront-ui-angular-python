import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-about-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ pageType: 'about' }" /> `,
})
export class AboutPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('brand-page', this.tenantStore.schemaName()));
}
