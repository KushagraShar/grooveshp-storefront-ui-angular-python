import { Component, computed } from '@angular/core';
import { useRoute } from '@core/routing/router';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-products-category-id-slug-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ categoryId: String(route.params.id) }" /> `,
})
export class ProductsCategoryIdSlugPage {
  protected readonly String = String;

  private readonly tenantStore = useTenantStore();
  protected readonly route = useRoute();
  protected readonly body = computed(() => resolvePage('products-category', this.tenantStore.schemaName()));
}
