import { Component, computed, input } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import type { BuilderSection } from '@shared/types/builder';
import { useTenantStore } from '@app/stores/tenant';
import { resolveChrome } from '@app/utils/variant-registry';

/** The store's sections below a page that has the window's width (the cart, the order confirmation): bands in the frame each design has for a page of sections. */
@Component({
  selector: 'app-storefront-section-bands',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: `
    <ng-template #trailTemplate></ng-template>
    <!-- The page above has its breadcrumb. -->
    <ng-container
      [uiDynamic]="frame()"
      [uiDynamicProps]="{ sections: sections() }"
      [uiDynamicSlots]="{ trail: trailTemplate }"
    />
  `,
})
export class StorefrontSectionBands {
  readonly sections = input.required<BuilderSection[]>();

  private readonly tenantStore = useTenantStore();
  protected readonly frame = computed(() => resolveChrome('page_frame', this.tenantStore.schemaName()));
}
