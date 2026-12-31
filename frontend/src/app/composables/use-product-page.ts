import type { Signal } from '@angular/core';
import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import { useProductAssurances } from './use-product-assurances';
import { useProductDetail } from './use-product-detail';

/**
 * The product the page is of, as the page loaded it (`Storefront/ProductDetail`):
 * what `useProductDetail` returns, the store's promises about it, and whether
 * the page shows its reviews (the store has them on, and the page a section for
 * them), so the stars link to them, and the structured data lists them, only then.
 */
export interface ProductPage extends Awaited<ReturnType<typeof useProductDetail>> {
  assurances: Awaited<ReturnType<typeof useProductAssurances>>;
  reviewsShown: Signal<boolean>;
}

const PRODUCT_PAGE: ContextKey<ProductPage> = Symbol('product-page');

export function provideProductPage(page: ProductPage): void {
  provideContext(PRODUCT_PAGE, page);
}

/**
 * The page's product, for a section of the product page. The sections load
 * nothing of their own, so a saved template holds no product and its cached
 * answer is the same for every one. A section placed where no product is has
 * nothing to draw and fails; like any section that fails, it takes only itself
 * away (`PageSection/Renderer`).
 */
export function useProductPage(): ProductPage {
  const page = injectContext(PRODUCT_PAGE, undefined);
  if (!page) throw new Error('A section of the product page was drawn on a page without a product');
  return page;
}
