import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { setup, useMounted } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiBadge } from '@ui/badge/badge';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { ImageLoading } from '@shared/types/utility/index';
import { ButtonProductAddToCart } from '@app/components/button/product/add-to-cart';
import { ButtonProductAddToFavourite } from '@app/components/button/product/add-to-favourite';
import { ImgWithFallback } from '@app/components/img-with-fallback';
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
import { ProductPricePerUnit } from './price-per-unit';
import { ProductPriorPrice } from './prior-price';
import { ProductRating } from './rating';
import { ProductRestockAlert } from './restock-alert';

/**
 * How long a product reads as new. Long enough that a fortnightly
 * restock is still "new" when a shopper comes back, short enough that
 * the badge means something.
 */
const NEW_FOR_DAYS = 21;

/**
 * One product, wherever products are listed.
 *
 * Four things decide whether a shopper clicks: the photograph, what it
 * is, what it costs, and whether it is worth buying. So the card is the
 * photograph on a sunken tile, and under it the brand, the name, the
 * rating and the price — nothing boxed around them.
 *
 * The photograph carries one badge, by priority (sold out, the percentage
 * of an announced reduction, new); stock running low is a line under the
 * price, where the shopper is deciding. The buy button is ALWAYS visible, not revealed on hover —
 * a hover-only control does not exist on a touch screen: an "Add" pill
 * on the photograph from `sm` up, an icon button beside the price on a
 * phone, as the design draws them. A sold-out product offers the restock
 * alert in both places instead, when the store sends alerts.
 *
 * Renders only the fields the payload has: a product without a brand or
 * reviews shows no brand line or stars. Search hits carry the same
 * `brandName`, `reviewCount`, `createdAt` and `lowStockThreshold` as a
 * product, so a listing card is the home card.
 */
@Component({
  selector: 'app-product-card',
  imports: [
    ButtonProductAddToCart,
    ButtonProductAddToFavourite,
    ImgWithFallback,
    LinkTo,
    ProductPricePerUnit,
    ProductPriorPrice,
    ProductRating,
    ProductRestockAlert,
    UiBadge,
    UiPrimitive,
  ],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class ProductCard {
  readonly product = input.required<CardProduct>();

  /**
   * The element the card renders as. `li` inside the `<ul>`/`<ol>` of a
   * listing, `div` inside a carousel or a grid that is not a list —
   * an `<li>` with no list parent is invalid markup and assistive
   * technology announces it as a list of one.
   */
  readonly as = input<string, string | undefined>('li', { transform: orDefault<string>('li') });
  /** `as`, which a template cannot read by its own name: the word is part of the template language. */
  protected readonly tag = this.as;

  readonly showAddToFavouriteButton = input<boolean, boolean | undefined>(true, {
    transform: orDefault<boolean>(true),
  });
  readonly showAddToCartButton = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly imgWidth = input<number, number | undefined>(420, { transform: orDefault<number>(420) });
  readonly imgHeight = input<number, number | undefined>(357, { transform: orDefault<number>(357) });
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

  protected readonly mounted = useMounted();

  protected readonly vm = setup(() => {
    // Off, reviews are gone everywhere — the stars on a card with them.
    const productReviewsEnabled = useStoreFeature('productReviews');
    const localePath = useLocalePath();
    const { productUrl } = useUrls();
    const { t, locale } = useStoreI18n('components/Product/Card', MESSAGES);
    const { $i18n } = useApp();
    const { user } = useUserSession();
    const userStore = useUserStore();
    const { getFavouriteIdByProductId } = userStore;
    const productAlertsEnabled = useStoreFeature('productAlerts');
    const selectProduct = useProductSelection();
    // Search results (`ProductMeiliSearchResult`) carry the product's id in
    // `master`; everything else carries it in `id`.
    const productId = computed(() => {
      const product = this.product();
      return 'master' in product ? product.master : product.id;
    });
    const productName = computed(() => {
      const product = this.product();
      return 'name' in product ? product.name : extractTranslated(product, 'name', locale());
    });
    // `useUrls` returns locale-less route paths; the card linked every
    // English shopper to the Greek product page.
    const to = computed(() => localePath({ path: productUrl(productId(), this.product().slug) }));
    const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(productId, this.product);
    const outOfStock = computed(() => (this.product().stock ?? 0) <= 0);
    const lowStockCount = computed(() => lowStockLeft(this.product()));
    // Sold out, with the store's alerts on: the way to hear when it is back.
    const restockAlert = computed(() => outOfStock() && productAlertsEnabled());
    const isNew = computed(() => {
      const product = this.product();
      if (!('createdAt' in product) || !product.createdAt) return false;
      const age = Date.now() - new Date(product.createdAt).getTime();
      return age >= 0 && age < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;
    });
    /**
     * The one thing worth saying in a corner of the photograph, most urgent
     * first: you cannot buy it, it is cheaper than usual, it is new.
     */
    const badge = computed(() => {
      if (outOfStock()) {
        return { label: t('sold_out'), color: 'neutral' as const, variant: 'soft' as const, class: undefined };
      }
      // Only an announced reduction names a percentage, computed from its
      // prior price; a product with none is not on offer as far as the
      // photograph says.
      if (announcement()) {
        return {
          // U+2212, the minus sign the design sets, not a hyphen.
          label: `−${announcement()!.percent}%`,
          color: 'neutral' as const,
          variant: 'solid' as const,
          class: 'bg-volt text-on-volt',
        };
      }
      if (isNew()) {
        return { label: t('new'), color: 'primary' as const, variant: 'solid' as const, class: undefined };
      }
      return undefined;
    });
    const addToCartName = computed(() => t('add_named', { name: productName() ?? '' }));
    const favouriteId = computed(() => getFavouriteIdByProductId(productId()));
    const onFavouriteDelete = () => this.favouriteDelete.emit();
    return {
      productReviewsEnabled,
      t,
      $i18n,
      user,
      selectProduct,
      productId,
      productName,
      to,
      displayFinalPrice,
      wasPrice,
      announcement,
      perUnit,
      outOfStock,
      lowStockCount,
      restockAlert,
      badge,
      addToCartName,
      favouriteId,
      onFavouriteDelete,
    };
  });
}
