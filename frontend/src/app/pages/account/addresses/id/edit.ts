import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-account-addresses-id-edit-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class AccountAddressesIdEditPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('account-addresses-id-edit', this.tenantStore.schemaName()));
}
