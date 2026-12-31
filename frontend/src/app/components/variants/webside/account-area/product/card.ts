import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { useShare } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { setup, useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { useUserSession } from '@core/session';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiDynamic } from '@ui/core/dynamic';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { LinkTo } from '@ui/link/link-to';
import type { Product } from '@shared/openapi/types.gen';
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
import { useText } from '@app/composables/use-text';
import { useUrls } from '@app/composables/use-urls';
import { useUserStore } from '@app/stores/user';
import { lowStockLeft } from '@app/utils/stock';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './card.i18n';

/**
 * How long a product reads as new. Long enough that a fortnightly
 * restock is still "new" when a shopper comes back, short enough that
 * the badge means something.
 */
const NEW_FOR_DAYS = 21;

@Component({
  selector: 'app-webside-account-area-product-card',
  imports: [
    ImgWithFallback,
    LinkTo,
    ProductPricePerUnit,
    ProductPriorPrice,
    ProductRating,
    UiButton,
    UiDynamic,
    UiPrimitive,
    WebsideButtonProductAddToCart,
    WebsideButtonProductAddToFavourite,
  ],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class WebsideAccountAreaProductCard {
  readonly product = input.required<Product>();

  /**
   * The element the card renders as. `li` inside the `<ul>`/`<ol>` of a
   * listing, `div` inside a carousel or a grid that is not a list —
   * an `<li>` with no list parent is invalid markup and assistive
   * technology announces it as a list of one.
   */
  readonly as = input<string, string | undefined>('li', { transform: orDefault<string>('li') });

  readonly showAddToFavouriteButton = input<boolean, boolean | undefined>(true, {
    transform: orDefault<boolean>(true),
  });
  readonly showShareButton = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly showAddToCartButton = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly imgWidth = input<number, number | undefined>(420, { transform: orDefault<number>(420) });
  readonly imgHeight = input<number, number | undefined>(420, { transform: orDefault<number>(420) });
  readonly showDescription = input(false, { transform: booleanAttribute });
  readonly imgLoading = input<ImageLoading>();

  readonly favouriteDelete = output<void>();

  protected readonly UiBadge = UiBadge;

  protected readonly mounted = useMounted();

  protected readonly vm = setup(() => {
    // Off, reviews are gone everywhere — the stars on a card with them.
    const productReviewsEnabled = useStoreFeature('productReviews');
    const localePath = useLocalePath();
    const { productUrl } = useUrls();
    const { t, locale } = useStoreI18n('components/variants/webside/AccountArea/Product/Card', MESSAGES);
    const { $i18n } = useApp();
    const { user } = useUserSession();
    const userStore = useUserStore();
    const { getFavouriteIdByProductId } = userStore;
    const { contentShorten } = useText();
    const selectProduct = useProductSelection();
    // Search results (`ProductMeiliSearchResult`) carry the product's id in
    // `master`; everything else carries it in `id`.
    const productId = computed(() => {
      const product = this.product();
      return 'master' in product && typeof product.master === 'number' ? product.master : product.id;
    });
    const productName = computed(() => {
      const product = this.product();
      if (!product) return undefined;
      if ('name' in product && typeof product.name === 'string') return product.name;
      return extractTranslated(product, 'name', locale());
    });
    const productDescription = computed(() => {
      const product = this.product();
      if (!product) return '';
      if ('description' in product && typeof product.description === 'string') return product.description;
      return extractTranslated(product, 'description', locale()) || '';
    });
    // `useUrls` returns locale-less route paths; the card linked every
    // English shopper to the Greek product page.
    const to = computed(() => localePath({ path: productUrl(productId(), this.product().slug) }));
    const outOfStock = computed(() => (this.product()?.stock ?? 0) <= 0);
    const isLowStock = computed(() => lowStockLeft(this.product()) !== null);
    const isNew = computed(() => {
      const createdAt = (this.product() as { createdAt?: string })?.createdAt;
      if (!createdAt) return false;
      const age = Date.now() - new Date(createdAt).getTime();
      return age >= 0 && age < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;
    });
    /**
     * The one thing worth saying about this product in a corner of its
     * photograph, most urgent first: you cannot buy it, you almost cannot
     * buy it, it is cheaper than usual, it is new.
     */
    const badge = computed(() => {
      if (outOfStock()) {
        return { label: t('out_of_stock'), color: 'neutral' as const };
      }
      if (isLowStock()) {
        return {
          label: t('only_n_left', { count: this.product().stock }),
          color: 'warning' as const,
        };
      }
      if (announcement()) {
        return {
          label: `-${announcement()!.percent}%`,
          color: 'error' as const,
        };
      }
      if (isNew()) {
        return { label: t('new'), color: 'secondary' as const };
      }
      return undefined;
    });
    const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(productId, this.product);
    const shareOptions = computed(() => ({
      title: productName() || '',
      text: productDescription(),
      url: isClient ? new URL(to(), window.location.origin).href : '',
    }));
    const { share, isSupported } = useShare(shareOptions);
    const startShare = async () => {
      try {
        await share();
      } catch (error) {
        log.error({ action: 'share:failed', error });
      }
    };
    const favouriteId = computed(() => getFavouriteIdByProductId(productId()));
    const onFavouriteDelete = () => this.favouriteDelete.emit();
    return {
      productReviewsEnabled,
      t,
      $i18n,
      user,
      contentShorten,
      selectProduct,
      productId,
      productName,
      productDescription,
      to,
      outOfStock,
      badge,
      displayFinalPrice,
      wasPrice,
      announcement,
      perUnit,
      isSupported,
      startShare,
      favouriteId,
      onFavouriteDelete,
    };
  });
}
