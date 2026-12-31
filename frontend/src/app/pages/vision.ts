import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-vision-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ pageType: 'vision' }" /> `,
})
export class VisionPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('brand-page', this.tenantStore.schemaName()));
}
