import { Component, input } from '@angular/core';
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
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductPricePerUnit } from './price-per-unit';
import { ProductPriorPrice } from './prior-price';
import { ProductRating } from './rating';
import { ProductSpotlightBold } from './spotlight-bold';
import { MESSAGES } from './spotlight.i18n';

/**
 * One product, picked out on its own: the photograph on a square tile
 * beside its name, rating, stock, price and the way to buy it. The hero
 * that sells one product (`hero_showcase`) draws it; anything else that
 * spotlights a single product can.
 *
 * Every piece is the product card's (`Product/Card`): the product page
 * link, `ProductRating` (with reviews on), the shopper's price with an
 * announced reduction's prior price, `lowStockLeft` and the sold-out
 * state. The add-to-cart button and the restock alert are the STORE'S
 * own: a design draws them its own way, so they come from
 * `resolvePart` (`utils/variant-registry.ts`), and this component
 * is the same in every design. A sold-out product offers the restock
 * alert (alerts on) instead of the button.
 *
 * On a phone the way to buy is a row of its own across the whole card,
 * under the picture and the text: beside the price, in a text column of
 * 104 to 136px at 320px, a design's button (138 to 166px wide) was cut
 * off, and at 390 it crowded the price. The card is then a grid whose
 * text and price rows sit beside the picture (the text column and the
 * price row become its items, `max-sm:contents`); from `sm` up it is
 * a row, the button beside the price.
 *
 * `look: 'bold'` is `Product/SpotlightBold`: the same product read the same
 * way (`useProductSpotlight`), drawn heavier.
 */
@Component({
  selector: 'app-product-spotlight',
  imports: [
    ImgWithFallback,
    LinkTo,
    ProductPricePerUnit,
    ProductPriorPrice,
    ProductRating,
    ProductSpotlightBold,
    UiDynamic,
  ],
  host: { 'data-host': '' },
  templateUrl: './spotlight.html',
})
export class ProductSpotlight {
  readonly product = input.required<ProductCard>();

  /** The buy button; the store's `cart` feature decides too. */
  readonly showAddToCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  /** `bold`: the heavier card a bold hero draws (`Product/SpotlightBold`). */
  readonly look = input<'bold'>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Product/Spotlight', MESSAGES);
    /** This component's texts, for its bold look (`Product/SpotlightBold`). */
    const texts = (key: string, named: Record<string, unknown> = {}, plural?: number) =>
      plural === undefined ? t(key, named) : t(key, named, plural);
    const { $i18n } = useApp();
    const productReviewsEnabled = useStoreFeature('productReviews');
    const { name, to, soldOut, lowStockCount, displayFinalPrice, wasPrice, announcement, perUnit, partInput, buy } =
      useProductSpotlight(this.product, () => this.showAddToCart(), {
        label: () => t('add_to_cart'),
        name: (name) => t('add_named', { name }),
      });
    return {
      t,
      texts,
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
      partInput,
      buy,
    };
  });
}
