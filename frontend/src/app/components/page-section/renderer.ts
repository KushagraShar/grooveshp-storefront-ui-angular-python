import { Component, ElementRef, computed, input, viewChild } from '@angular/core';
import { useResizeObserver } from '@core/browser';
import { ContextNode } from '@core/context';
import { inputsOf, setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '@shared/constants/builder-editor';
import type { BuilderSection } from '@shared/types/builder';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { provideBuilderMark } from '@app/composables/use-builder-mark';
import { provideClosedElements } from '@app/composables/use-closed-elements';
import { provideFormSource } from '@app/composables/use-form-source';
import { useAnchoredPageType, useIsPageAnchor } from '@app/composables/use-page-anchor';
import { useBlankPlaces, usePagePlaces } from '@app/composables/use-page-contents';
import { providePageSectionPlacement } from '@app/composables/use-page-section-placement';
import type { PageSectionPlacement } from '@app/composables/use-page-section-placement';
import { provideTrackingSection } from '@app/composables/use-promotion-tracking';
import { provideSectionVideos } from '@app/composables/use-section-videos';
import { useTenantStore } from '@app/stores/tenant';
import { resolveSectionComponent } from '@app/utils/component-registry';
import { PageSectionBody } from './body';
import { PageSectionBoundary } from './boundary';
import { PageSectionFailedNote } from './failed-note';

@Component({
  selector: 'app-page-section-renderer',
  imports: [PageSectionBody, PageSectionBoundary, PageSectionFailedNote, UiAttrs, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './renderer.html',
})
export class PageSectionRenderer {
  readonly section = input.required<BuilderSection>();
  readonly position = input<number, number | undefined>(0, { transform: orDefault<number>(0) });

  /** Where the page is drawn; a hero hints its image as the LCP only when it leads the page. */
  readonly placement = input<PageSectionPlacement, PageSectionPlacement | undefined>('top', {
    transform: orDefault<PageSectionPlacement>('top'),
  });

  private readonly box = viewChild<ElementRef<HTMLElement>>('boxRef');

  protected readonly vm = setup(() => {
    providePageSectionPlacement(this.placement()!);
    provideSectionVideos(() => this.section().embeddedVideos);
    provideFormSource(() => this.section().formSource);
    provideTrackingSection(() =>
      inputsOf({ section: this.section, position: this.position, placement: this.placement }),
    );
    provideClosedElements();
    const tenantStore = useTenantStore();
    const Body = PageSectionBody;
    const Boundary = PageSectionBoundary;
    const pageType = useAnchoredPageType();
    const component = computed(() =>
      resolveSectionComponent(this.section().componentType, tenantStore.schemaName(), pageType),
    );
    // On the editor's preview each section is wrapped in an element that
    // carries its node id, so a click selects it there and the editor can
    // outline it (`builder/canvas/bridge.ts`). The wrapper is
    // `display: contents`, no box of its own, so the page's grid and gaps are
    // the store's, and the attribute does not depend on a design passing
    // attributes through to its root. Off the canvas there is no wrapper.
    const onCanvas = useBuilderSurface() === 'canvas';
    const canvasMark = { [BUILDER_CANVAS_NODE_ATTRIBUTE]: this.section().id };
    // A section's static parts (at any depth) mark themselves inside it (`useBuilderMark`).
    if (onCanvas) provideBuilderMark();
    /**
     * The page's own anchor is what the page is for: without it there is no page,
     * so its failure is the page's and is not hidden here. Another page's anchor,
     * which only a broken document holds, is a section like any other.
     */
    const anchor = useIsPageAnchor(() => this.section());
    /**
     * Where a link of the page's contents leads (`page_contents`): the section
     * stands in a box with that id, on a page that holds one alone. A box that
     * shows nothing is no place to lead to, and no gap of the page's grid.
     */
    const places = usePagePlaces();
    const target = computed(() => places().find(({ id }) => id === `section-${this.section().id}`)?.id);
    const blank = useBlankPlaces();
    useResizeObserver(this.box, ([entry]) => {
      const place = target();
      if (place) blank.update((places) => ({ ...places, [place]: entry!.contentRect.height === 0 }));
    });
    return { Body, Boundary, component, onCanvas, canvasMark, anchor, target };
  });
}
