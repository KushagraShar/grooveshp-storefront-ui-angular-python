import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiBadge } from '@ui/badge/badge';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { ImageLoading } from '@shared/types/utility/index';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ProductPriorPrice } from '@app/components/product/prior-price';
import { ProductRating } from '@app/components/product/rating';
import { WebsideButtonProductAddToCart } from '@app/components/variants/webside/button/product/add-to-cart';
import { WebsideButtonProductAddToFavourite } from '@app/components/variants/webside/button/product/add-to-favourite';
import { useProductSelection } from '@app/composables/use-item-list-tracking';
import { useShopperPrice } from '@app/composables/use-shopper-price';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { useUserStore } from '@app/stores/user';
import type { CardProduct } from '@app/types/product';
import { lowStockLeft } from '@app/utils/stock';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './card.i18n';
import { WebsideProductNotifyMe } from './notify-me';

@Component({
  selector: 'app-webside-product-card',
  imports: [
    ImgWithFallback,
    LinkTo,
    ProductPricePerUnit,
    ProductPriorPrice,
    ProductRating,
    UiBadge,
    UiPrimitive,
    WebsideButtonProductAddToCart,
    WebsideButtonProductAddToFavourite,
    WebsideProductNotifyMe,
  ],
  host: { 'data-host': '' },
  styleUrl: './card.css',
  templateUrl: './card.html',
})
export class WebsideProductCard {
  readonly product = input.required<CardProduct>();

  /**
   * The element the card renders as: `li` inside the `<ul>`/`<ol>` of a
   * listing, `div` on a slide of a rail, which is no list.
   */
  readonly as = input<string, string | undefined>('li', { transform: orDefault<string>('li') });

  readonly showAddToFavouriteButton = input<boolean, boolean | undefined>(true, {
    transform: orDefault<boolean>(true),
  });
  readonly showAddToCartButton = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly imgWidth = input<number, number | undefined>(420, { transform: orDefault<number>(420) });
  readonly imgHeight = input<number, number | undefined>(420, { transform: orDefault<number>(420) });
  readonly imgLoading = input<ImageLoading>();

  /**
   * The first card of a listing is the page's LCP: its photograph is
   * preloaded and fetched at high priority. `preload` also sets the
   * priority of the preload link; the `<img>` takes `imgFetchPriority`.
   */
  readonly imgFetchPriority = input<'high' | 'low' | 'auto'>();

  readonly preload = input(false, { transform: booleanAttribute });

  readonly favouriteDelete = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    /**
     * webside's product card, as its design board draws it: a bordered tile with
     * the square photograph on a light tile, its stock as a pill over the
     * photograph's corner and the heart as a round button in the other, the name,
     * the rating where there is one, and ONE row with the price and the way to
     * buy (the add-to-cart button, or the restock alert when it is sold out).
     *
     * In a phone's narrow column (the card's container, which exists below `sm`
     * only) it is compact: no border, the pill at the photograph's foot, a
     * smaller name and price, and the buy button as its icon alone, 44px square,
     * its label kept for a screen reader.
     */
    const { productUrl } = useUrls();
    const { t, locale } = useStoreI18n('components/variants/webside/Product/Card', MESSAGES);
    // Off, reviews are gone everywhere — the stars on a card with them.
    const productReviewsEnabled = useStoreFeature('productReviews');
    const productAlertsEnabled = useStoreFeature('productAlerts');
    const { $i18n } = useApp();
    const { user } = useUserSession();
    const userStore = useUserStore();
    const { getFavouriteIdByProductId } = userStore;
    const selectProduct = useProductSelection();
    // Get the correct product ID for URLs and API calls
    // For search results (ProductMeiliSearchResult), use 'master' field
    // For regular Product objects, use 'id' field
    const productId = computed(() => {
      const product = this.product();
      if ('master' in product && typeof product.master === 'number') {
        return product.master;
      }
      return product.id;
    });
    const productName = computed(() => {
      const product = this.product();
      if (!product) return undefined;
      if ('name' in product) return product.name;
      return extractTranslated(product, 'name', locale());
    });
    const alt = computed(() => productName());
    const soldOut = computed(() => this.product().stock === 0);
    const isLowStock = computed(() => lowStockLeft(this.product()) !== null);
    const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(productId, this.product);
    const favouriteId = computed(() => getFavouriteIdByProductId(productId()));
    const onFavouriteDelete = () => this.favouriteDelete.emit();
    return {
      productUrl,
      t,
      productReviewsEnabled,
      productAlertsEnabled,
      $i18n,
      user,
      selectProduct,
      productId,
      productName,
      alt,
      soldOut,
      isLowStock,
      displayFinalPrice,
      wasPrice,
      announcement,
      perUnit,
      favouriteId,
      onFavouriteDelete,
    };
  });
}
