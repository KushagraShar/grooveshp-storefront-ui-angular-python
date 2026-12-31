import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { setup } from '@core/lifecycle';
import { UiDynamic } from '@ui/core/dynamic';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { ProductCard } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useProductSpotlight } from '@app/composables/use-product-spotlight';
import { useStoreFeature } from '@app/composables/use-store-feature';
import type { DesignPartInput } from '@app/utils/variant-registry';
import { ProductPricePerUnit } from './price-per-unit';
import { ProductPriorPrice } from './prior-price';
import { ProductRating } from './rating';

/**
 * One product, picked out on its own, in the bold look a bold hero draws
 * (`Product/Spotlight` with `look: 'bold'`): a raised card, the photograph on
 * a light tile, the name, then one line of rating (one star, the figure and
 * the count in brackets) and stock in its status colour, then the price beside
 * the store's own way to buy at every width. On a phone the line keeps only
 * the stock, and the buy button is its icon alone, 48px square, its label kept
 * for a screen reader (the accessible name holds it, WCAG 2.5.3).
 *
 * The product is read as `Product/Spotlight` reads it (`useProductSpotlight`):
 * the shopper's price, the prior price of an announced reduction, the stock,
 * the add-to-cart part or the restock alert. Every colour is a token.
 */
@Component({
  selector: 'app-product-spotlight-bold',
  imports: [ImgWithFallback, LinkTo, ProductPricePerUnit, ProductPriorPrice, ProductRating, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './spotlight-bold.html',
})
export class ProductSpotlightBold {
  readonly product = input.required<ProductCard>();

  /** The buy button; the store's `cart` feature decides too. */
  readonly showAddToCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  /**
   * The section's own texts (its `useStoreI18n` namespace), so a store's
   * edited wording follows when it switches look.
   */
  readonly texts = input.required<(key: string, named?: Record<string, unknown>, plural?: number) => string>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const t = this.texts();
    const { $i18n } = useApp();
    const productReviewsEnabled = useStoreFeature('productReviews');
    const { name, to, soldOut, lowStockCount, displayFinalPrice, wasPrice, announcement, perUnit, partInput, buy } =
      useProductSpotlight(this.product, () => this.showAddToCart(), {
        label: () => t('add_to_cart'),
        name: (name) => t('add_named', { name }),
      });
    const buyInput = computed<DesignPartInput>(() => ({ ...partInput(), leadingIcon: true }));
    return {
      t,
      $i18n,
      productReviewsEnabled,
      name,
      to,
      soldOut,
      lowStockCount,
      displayFinalPrice,
      wasPrice,
      announcement,
      perUnit,
      buy,
      buyInput,
    };
  });
}
