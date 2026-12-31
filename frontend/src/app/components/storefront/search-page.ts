import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { provideSearchPage } from '@app/composables/use-search-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorefrontSearch } from '@app/composables/use-storefront-search';
import { StorefrontAnchoredPage } from './anchored-page';
import { StorefrontSearch } from './search';
import { MESSAGES } from './search-page.i18n';

/** How many guides sit beside the products. */
const ASIDE_GUIDES = 3;

@Component({
  selector: 'app-storefront-search-page',
  imports: [PageBreadcrumb, PageTrail, StorefrontAnchoredPage, StorefrontSearch, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './search-page.html',
})
export class StorefrontSearchPage {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/SearchPage', MESSAGES);
    const [search, { page, sections }] = await Promise.all([
      useStorefrontSearch({ asideGuides: ASIDE_GUIDES }),
      useBuilderSections('search'),
    ]);
    scope(() => provideSearchPage(search));
    return { t, page, sections };
  });
}
