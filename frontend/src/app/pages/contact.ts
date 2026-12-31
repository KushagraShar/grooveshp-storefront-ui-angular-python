import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-contact-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ pageType: 'contact' }" /> `,
})
export class ContactPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('template-page', this.tenantStore.schemaName()));
}
