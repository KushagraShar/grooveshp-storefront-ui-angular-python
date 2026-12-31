import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-account2fa-recovery-codes-generate-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class Account2faRecoveryCodesGeneratePage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() =>
    resolvePage('account-2fa-recovery-codes-generate', this.tenantStore.schemaName()),
  );
}
