import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-account-favourites-products-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class AccountFavouritesProductsPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('account-favourites-products', this.tenantStore.schemaName()));
}
