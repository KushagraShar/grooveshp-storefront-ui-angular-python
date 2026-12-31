import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { provideListingPage } from '@app/composables/use-listing-page';
import { provideListingScope } from '@app/composables/use-listing-scope';
import { useProductCategoryPage } from '@app/composables/use-products-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideStorefrontProductListing } from './product-listing';
import { MESSAGES } from './products-category.i18n';

@Component({
  selector: 'app-webside-storefront-products-category',
  imports: [StorefrontAnchoredPage, UiSlot, WebsideStorefrontProductListing],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './products-category.html',
})
export class WebsideStorefrontProductsCategory {
  /** The category listed: the one the route names, or the one a builder preview draws the page on. */
  readonly categoryId = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/ProductsCategory', MESSAGES);
    // The filters and the tree on this page are about this category.
    provideListingScope({ categoryId: Number(this.categoryId()) });
    // The store's sections are read beside the category, never with its id: one
    // answer serves every category.
    const [{ categoryName, categoryIntro, categoryFooter }, { page, sections }] = await Promise.all([
      useProductCategoryPage(this.categoryId(), t),
      useBuilderSections('products-category'),
    ]);
    scope(() =>
      provideListingPage({
        title: computed(() => categoryName() || t('title')),
        intro: categoryIntro,
        footer: categoryFooter,
      }),
    );
    return { page, sections };
  });
}
