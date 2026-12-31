import { Component, computed } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';

@Component({
  selector: 'app-info-slug-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: `
    @if (vm(); as vm) {
      <ng-container [uiDynamic]="vm.body()" [uiDynamicProps]="{ slug: vm.route.params.slug }" />
    }
  `,
})
export class InfoSlugPage {
  protected readonly vm = setup(() => {
    const tenantStore = useTenantStore();
    const route = useRoute();
    const body = computed(() => resolvePage('info', tenantStore.schemaName()));
    return { route, body };
  });
}
