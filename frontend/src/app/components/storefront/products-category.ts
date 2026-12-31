import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useCategoryForest } from '@app/composables/use-category-forest';
import { provideListingPage } from '@app/composables/use-listing-page';
import { provideListingScope } from '@app/composables/use-listing-scope';
import type { ListingScope } from '@app/composables/use-listing-scope';
import { useProductCategoryPage } from '@app/composables/use-products-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { StorefrontAnchoredPage } from './anchored-page';
import { StorefrontProductListing } from './product-listing';
import { MESSAGES } from './products-category.i18n';

@Component({
  selector: 'app-storefront-products-category',
  imports: [PageBreadcrumb, PageTrail, StorefrontAnchoredPage, StorefrontProductListing, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './products-category.html',
})
export class StorefrontProductsCategory {
  /** The category listed: the one the route names, or the one a builder preview draws the page on. */
  readonly categoryId = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (within) => {
    const { t } = useStoreI18n('components/Storefront/ProductsCategory', MESSAGES);
    // The filters, chips and tree on this page are about this category.
    const scope: ListingScope = { categoryId: Number(this.categoryId()) };
    provideListingScope(scope);
    const { trail } = useCategoryForest(scope);
    // The store's sections are read beside the category, never with its id: one
    // answer serves every category.
    const [{ categoryName, categoryDescription, categoryFooter }, { page, sections }] = await Promise.all([
      useProductCategoryPage(this.categoryId(), t),
      useBuilderSections('products-category'),
    ]);
    // The category's OWN name, which is the subject of the page.
    within(() =>
      provideListingPage({
        title: computed(() => categoryName() || t('title')),
        description: categoryDescription,
        footer: categoryFooter,
      }),
    );
    /**
     * Home → Products → each parent → this category. The tree's own trail
     * where it has one; before the categories arrive, the category alone.
     */
    const breadcrumb = computed(() => [
      { label: t('products'), to: '/products' },
      ...(trail().length ? trail().map((node) => ({ label: node.label, to: node.to })) : [{ label: categoryName() }]),
    ]);
    return { page, sections, breadcrumb };
  });
}
