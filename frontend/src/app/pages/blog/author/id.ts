import { Component, computed } from '@angular/core';
import { useRoute } from '@core/routing/router';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-blog-author-id-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: ` <ng-container [uiDynamic]="body()" [uiDynamicProps]="{ authorId: String(route.params.id) }" /> `,
})
export class BlogAuthorIdPage {
  protected readonly String = String;

  private readonly tenantStore = useTenantStore();
  protected readonly route = useRoute();
  protected readonly body = computed(() => resolvePage('blog-author', this.tenantStore.schemaName()));
}
