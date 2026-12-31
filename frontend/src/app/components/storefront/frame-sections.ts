import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiSlot } from '@ui/core/slot';
import { PRIVATE_SECTIONS_WITHIN_MS } from '@shared/constants/builder';
import { sectionsUnder, videosAsLinks } from '@shared/page-sections';
import type { FramedPageType } from '@shared/utils/static-layout-routes';
import { PageSectionStack } from '@app/components/page-section/stack';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useSectionsAroundAnchor } from '@app/composables/use-page-anchor';
import { StorefrontSectionBands } from './section-bands';
import { StorefrontSectionsBelow } from './sections-below';

/**
 * The store's sections of a page that stands in a frame (`Storefront/FramedPage`),
 * at the width of the frame's column (`PageSection/Stack`), or as bands where
 * the page has none. Nothing waits for
 * them: the server has their document for a second at most, for their place to be
 * in its HTML, and the browser draws the page without it. One nobody saved, or
 * that cannot be read, or that is late, is no section. The document is the
 * store's and the same for everybody: nothing of the visitor is in it. A video in
 * a text stays a link, so no other site is on the page, and under an address that
 * holds a key no section asks the store for anything (`sectionsUnder`).
 */
@Component({
  selector: 'app-storefront-frame-sections',
  imports: [PageSectionStack, StorefrontSectionBands, StorefrontSectionsBelow, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './frame-sections.html',
})
export class StorefrontFrameSections {
  readonly pageType = input.required<FramedPageType>();
  readonly bands = input(false, { transform: booleanAttribute });
  readonly awaited = input(false, { transform: booleanAttribute });

  protected readonly state = asyncSetup(async () => {
    const route = useRoute();
    // Before the wait: what is handed down to the sections has to be there when they are drawn.
    const saved = signal<Pick<Awaited<ReturnType<typeof useBuilderSections>>, 'sections'> | undefined>(undefined);
    const { anchor, below } = useSectionsAroundAnchor(() => saved()?.sections() ?? [], this.pageType());
    const drawn = computed(() => videosAsLinks(sectionsUnder(route.fullPath, below())));
    saved.set(await useBuilderSections(this.pageType(), { hold: false, within: PRIVATE_SECTIONS_WITHIN_MS }));
    return { anchor, drawn };
  });

  /** The section that stands for the page itself, once the store's sections are known. */
  readonly anchor = computed(() => this.state()?.anchor());
}
