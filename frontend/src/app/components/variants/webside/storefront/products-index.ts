import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHeading } from '@shared/page-sections';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsidePageBreadcrumb } from '@app/components/variants/webside/page/breadcrumb';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { provideListingPage } from '@app/composables/use-listing-page';
import { provideListingScope } from '@app/composables/use-listing-scope';
import { useProductsIndexPage } from '@app/composables/use-products-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideStorefrontProductListing } from './product-listing';
import { MESSAGES } from './products-index.i18n';

@Component({
  selector: 'app-webside-storefront-products-index',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiSlot,
    WebsidePageBreadcrumb,
    WebsidePageTitle,
    WebsideStorefrontProductListing,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './products-index.html',
})
export class WebsideStorefrontProductsIndex {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly sectionsProvideHeading = sectionsProvideHeading;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/ProductsIndex', MESSAGES);
    // The whole store: no category narrows the filters or the tree.
    provideListingScope({ categoryId: undefined });
    provideListingPage({ title: computed(() => t('title')) });
    const [{ page, sections }] = await Promise.all([useBuilderPage('products'), useProductsIndexPage(t)]);
    return { t, page, sections };
  });
}
