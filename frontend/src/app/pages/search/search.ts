import { Component, computed } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

// Internal search-results pages are thin/duplicate by construction and
@Component({
  selector: 'app-search-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" /> `,
})
export class SearchPage {
  private readonly tenantStore = useTenantStore();
  protected readonly body = computed(() => resolvePage('search', this.tenantStore.schemaName()));
}
