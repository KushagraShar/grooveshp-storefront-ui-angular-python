import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-account-password-reset-key-key-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class AccountPasswordResetKeyKeyPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('password-reset-key', this.tenantStore.schemaName()));
}
