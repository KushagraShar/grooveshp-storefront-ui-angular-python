import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { provideListingPage } from '@app/composables/use-listing-page';
import { provideListingScope } from '@app/composables/use-listing-scope';
import { useProductsIndexPage } from '@app/composables/use-products-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { StorefrontAnchoredPage } from './anchored-page';
import { StorefrontProductListing } from './product-listing';
import { MESSAGES } from './products-index.i18n';

@Component({
  selector: 'app-storefront-products-index',
  imports: [PageBreadcrumb, PageTrail, StorefrontAnchoredPage, StorefrontProductListing, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './products-index.html',
})
export class StorefrontProductsIndex {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/ProductsIndex', MESSAGES);
    // The whole store: no category narrows the filters, chips or tree.
    provideListingScope({ categoryId: undefined });
    provideListingPage({ title: computed(() => t('title')), description: computed(() => t('seo.description')) });
    const [{ page, sections }] = await Promise.all([useBuilderPage('products'), useProductsIndexPage(t)]);
    return { t, page, sections };
  });
}
