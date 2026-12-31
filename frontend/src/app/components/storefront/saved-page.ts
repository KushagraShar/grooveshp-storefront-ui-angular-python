import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, inject, Injector, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import type { BuilderSection } from '@shared/types/builder';
import { standardPageTypes } from '@shared/utils/static-layout-routes';
import type { AnchoredPageType } from '@shared/utils/static-layout-routes';
import { providePageAnchor, usePageAnchor } from '@app/composables/use-page-anchor';
import { usePageDrawing } from '@app/composables/use-page-drawing';
import type { PageDrawingProps } from '@app/composables/use-page-drawing';
import { useTenantStore } from '@app/stores/tenant';
import { resolveChrome } from '@app/utils/variant-registry';

/** An anchor its page draws itself (`providePageDrawing`), as a section. In this file: only a page with sections needs it. */
@Component({
  selector: 'app-page-drawing',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  template: '<ng-container [ngTemplateOutlet]="drawing()" [ngTemplateOutletContext]="props()" [ngTemplateOutletInjector]="injector" />',
})
export class PageDrawing {
  /** The page wrote the template outside its sections: with the injector of this place, what it draws knows the sections around it. */
  protected readonly injector = inject(Injector);
  protected readonly drawing = usePageDrawing();
  private readonly anchor = usePageAnchor();
  protected readonly props = computed<PageDrawingProps>(() => ({
    heading: this.anchor.heading(),
    above: this.anchor.position() > 0,
    below: this.anchor.position() < this.anchor.sections().length - 1,
  }));
}

/**
 * A page that loads what its anchor shows (a product, a category, a search), as
 * the store saved it: its sections with the anchor among them, in the design's
 * frame. In a file of its own, because the machinery that draws sections is 8 kB
 * of script a page no store saved needs none of.
 */
@Component({
  selector: 'app-storefront-saved-page',
  imports: [NgTemplateOutlet, UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './saved-page.html',
})
export class StorefrontSavedPage {
  readonly pageType = input.required<AnchoredPageType>();
  readonly sections = input.required<BuilderSection[]>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly vm = setup(() => {
    const tenantStore = useTenantStore();
    const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName()));
    /** The page's own sections, each once: a second one would repeat its ids (`#reviews`). */
    const own = new Set(standardPageTypes(this.pageType(), tenantStore.schemaName()));
    const once = computed(() =>
      this.sections().filter(
        ({ componentType }, index, all) =>
          !own.has(componentType) || all.findIndex((section) => section.componentType === componentType) === index,
      ),
    );
    const drawn = providePageAnchor(() => once(), this.pageType());
    return { frame, drawn };
  });
}
