import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-account-reauthenticate-code-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class AccountReauthenticateCodePage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('reauthenticate-code', this.tenantStore.schemaName()));
}
