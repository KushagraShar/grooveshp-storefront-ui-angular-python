import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-account2fa-reauthenticate-recovery-codes-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class Account2faReauthenticateRecoveryCodesPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() =>
    resolvePage('2fa-reauthenticate-recovery-codes', this.tenantStore.schemaName()),
  );
}
