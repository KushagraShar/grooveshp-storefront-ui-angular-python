import { Component, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { ProductsBrowse } from '@app/components/products/browse';
import { ProductsCategoryChips } from '@app/components/products/category-chips';
import { ProductsHeader } from '@app/components/products/header';
import { useListingPage } from '@app/composables/use-listing-page';
import { usePageAnchor } from '@app/composables/use-page-anchor';

/**
 * The anchor (`PAGE_ANCHORS`) of the pages that list products: the heading, the
 * chips of the categories, the filters, the sorting, the products and their
 * pages. What it is about is the page's (`useListingPage`, `useListingScope`),
 * so a saved page names no category and serves every one.
 */
@Component({
  selector: 'app-storefront-product-listing',
  imports: [ProductsBrowse, ProductsCategoryChips, ProductsHeader, UiAttrs, UiContainer],
  host: { 'data-host': '' },
  templateUrl: './product-listing.html',
})
export class StorefrontProductListing {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly trustedHtml = trustedHtml;

  protected readonly listingPage = useListingPage();
  protected readonly pageAnchor = usePageAnchor();
}
