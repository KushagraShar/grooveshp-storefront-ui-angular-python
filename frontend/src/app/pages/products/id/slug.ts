import { Component, computed } from '@angular/core';
import { useRoute } from '@core/routing/router';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-products-id-slug-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ productId: String(route.params.id) }" /> `,
})
export class ProductsIdSlugPage {
  protected readonly String = String;

  private readonly tenantStore = useTenantStore();
  protected readonly route = useRoute();
  protected readonly body = computed(() => resolvePage('product', this.tenantStore.schemaName()));
}
