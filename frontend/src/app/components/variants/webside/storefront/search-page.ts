import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { provideSearchPage } from '@app/composables/use-search-page';
import { useStorefrontSearch } from '@app/composables/use-storefront-search';
import { WebsideStorefrontSearch } from './search';
import { WebsideStorefrontSearchTrail } from './search-trail';

@Component({
  selector: 'app-webside-storefront-search-page',
  imports: [StorefrontAnchoredPage, UiSlot, WebsideStorefrontSearch],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './search-page.html',
})
export class WebsideStorefrontSearchPage {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    // Webside shows no guides beside the products; its breadcrumb is in the
    // anchor's own band, which a section above it is drawn before: a section that
    // holds the trail has the same one from here.
    const [search, { page, sections, trail }] = await Promise.all([
      useStorefrontSearch({ asideGuides: 0 }),
      useBuilderSections('search'),
    ]);
    scope(() => provideSearchPage(search));
    trail.crumbs.set(() => ({ component: WebsideStorefrontSearchTrail }));
    return { page, sections };
  });
}
