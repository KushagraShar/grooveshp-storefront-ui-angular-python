import { Component, input, viewChild } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsideProductCategoriesNav } from '@app/components/variants/webside/product/categories/nav';
import { WebsideProductsList } from '@app/components/variants/webside/products/list';
import { WebsideProductsSidebar } from '@app/components/variants/webside/products/sidebar/sidebar';
import { useDevice } from '@app/composables/use-device';
import { useListingPage } from '@app/composables/use-listing-page';
import { useListingScope } from '@app/composables/use-listing-scope';
import { usePageAnchor } from '@app/composables/use-page-anchor';

/**
 * webside's drawing of the anchor (`PAGE_ANCHORS`) of the pages that list
 * products: the filters in a column, or in a drawer on a phone, beside the
 * products. A category heads it with its name and its texts; the store's whole
 * list has a hidden h1 above it (`ProductsIndex`) and links the categories.
 */
@Component({
  selector: 'app-webside-storefront-product-listing',
  imports: [UiContainer, WebsidePageTitle, WebsideProductCategoriesNav, WebsideProductsList, WebsideProductsSidebar],
  host: { 'data-host': '' },
  templateUrl: './product-listing.html',
})
export class WebsideStorefrontProductListing {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;
  protected readonly cx = cx;

  protected readonly sidebarRef = viewChild<WebsideProductsSidebar>('sidebarRefRef');
  protected readonly listingPage = useListingPage();
  protected readonly listingScope = useListingScope();
  protected readonly pageAnchor = usePageAnchor();
  protected readonly device = useDevice();
}
