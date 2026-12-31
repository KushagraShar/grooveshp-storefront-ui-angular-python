import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import { isClient } from '@core/platform';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { PAGE_ANCHORS } from '@shared/utils/static-layout-routes';
import type { TemplatePageType } from '@shared/utils/static-layout-routes';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { providePageAnchor } from '@app/composables/use-page-anchor';
import { useTenantStore } from '@app/stores/tenant';
import { preloadComponent } from '@app/utils/async-component';
import { resolveSectionComponent } from '@app/utils/component-registry';
import { resolveChrome } from '@app/utils/variant-registry';

/**
 * A page whose working part is a section, its anchor (`PAGE_ANCHORS`): the
 * published page's sections in their order with the anchor among them, in the
 * design's own frame. One body for every such page and every design; what
 * differs per design is the frame and the anchor's own drawing
 * (`<anchor>@<schema>`, `utils/component-registry.ts`).
 */
@Component({
  selector: 'app-storefront-template-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  template: `
    @if (state(); as vm) {
      <ng-container
        [uiDynamic]="vm.frame()"
        [uiDynamicProps]="{ sections: vm.sections(), class: rootClass(), ...rootAttrs() }"
      />
    }
  `,
})
export class StorefrontTemplatePage {
  readonly pageType = input.required<TemplatePageType>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    const tenantStore = useTenantStore();
    const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName()));
    // On a navigation in the browser the files of the frame and of the anchor are
    // asked for together with the page's sections, not after them.
    if (isClient) {
      const anchor = resolveSectionComponent(PAGE_ANCHORS[this.pageType()], tenantStore.schemaName());
      for (const component of [frame(), anchor]) if (component) preloadComponent(component);
    }
    const { sections: published } = await useBuilderPage(this.pageType());
    const sections = scope(() => providePageAnchor(() => published(), this.pageType()));
    return { frame, sections };
  });
}
