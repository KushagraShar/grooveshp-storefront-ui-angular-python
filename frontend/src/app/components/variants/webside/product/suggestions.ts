import { booleanAttribute, Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { useApp } from '@core/app-context';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { inputsOf, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { Product, RecommendationReason, SurfaceEnum } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ProductPriorPrice } from '@app/components/product/prior-price';
import { ProductRating } from '@app/components/product/rating';
import { WebsideButtonProductAddToCart } from '@app/components/variants/webside/button/product/add-to-cart';
import { WebsideButtonProductAddToFavourite } from '@app/components/variants/webside/button/product/add-to-favourite';
import { useB2BPricing } from '@app/composables/use-b2b-pricing';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useProductSuggestions } from '@app/composables/use-product-suggestions';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { useUserStore } from '@app/stores/user';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './suggestions.i18n';

type Tile = { product: Product; reason: RecommendationReason };

// Two tiles per view on a phone (as the catalogue grid), three on a
// tablet, four on desktop, with a peek of the next; arrows only where
// there is a pointer, drawn inside the viewport so the page's content
// frame is never overrun. One mobile-first config — no user-agent
// branching, so the layout stays right in device emulation where the
// UA says "desktop" at 375px.
const carouselUI = {
  root: 'w-full max-w-full',
  viewport: 'overflow-hidden w-full',
  container: 'flex w-full items-stretch',
  item: `
    min-w-0 shrink-0 grow-0 basis-1/2 h-full
    md:basis-1/3
    lg:basis-1/4
  `,
  prev: 'hidden md:inline-flex start-2 sm:start-2',
  next: 'hidden md:inline-flex end-2 sm:end-2',
};

const arrowButton = {
  color: 'neutral',
  variant: 'solid',
  size: 'lg',
  square: true,
} as const;

@Component({
  selector: 'app-webside-product-suggestions',
  imports: [
    ImgWithFallback,
    LinkTo,
    ProductPricePerUnit,
    ProductPriorPrice,
    ProductRating,
    UiAttrs,
    UiCarousel,
    UiSlot,
    WebsideButtonProductAddToCart,
    WebsideButtonProductAddToFavourite,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './suggestions.html',
})
export class WebsideProductSuggestions {
  /**
   * Which slot the engine answers for. Selects the merchant's chain,
   * limit and minimum fill for this placement.
   */
  readonly surface = input.required<SurfaceEnum>();

  /**
   * The product the shopper is looking at. Without one (and without
   * ``seedIds``) the strip asks for the surface's store-wide answer —
   * the empty cart.
   */
  readonly seedId = input<number>();

  /**
   * The basket the engine answers for — the cart page passes the cart's
   * product ids. An empty list asks nothing.
   */
  readonly seedIds = input<readonly number[]>();

  /**
   * Override the slot's limit (capped at 12 by the API).
   */
  readonly limit = input<number>();

  /**
   * Hide the section heading where the surrounding layout already
   * gives the strip enough context.
   */
  readonly hideTitle = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly localePath = useLocalePath();

  protected readonly carouselUI = carouselUI;
  protected readonly arrowButton = arrowButton;

  private readonly suggestionStrip = viewChild('suggestionStripRef', { read: ElementRef<HTMLElement> });
  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  protected readonly vm = setup(() => {
    const cartEnabled = useStoreFeature('cart');
    const { t, locale } = useStoreI18n('components/variants/webside/Product/Suggestions', MESSAGES);
    const { productUrl } = useUrls();
    // Off, reviews are gone everywhere — the stars on a card with them.
    const productReviewsEnabled = useStoreFeature('productReviews');
    const { $i18n } = useApp();
    const { user } = useUserSession();
    const { getFavouriteIdByProductId } = useUserStore();
    // `Product.name` lives under `translations.<locale>`, as on every
    // parler model — the same reader as Product/Card.
    const productName = (product: Product) => extractTranslated(product, 'name', locale()) ?? '';
    const { data, onCardClick } = useProductSuggestions(
      inputsOf({
        surface: this.surface,
        seedId: this.seedId,
        seedIds: this.seedIds,
        limit: this.limit,
      }),
      this.suggestionStrip,
    );
    const tiles = computed<Tile[]>(() =>
      (data()?.items ?? []).map((item) => ({ product: item.product, reason: item.reason })),
    );
    const hasItems = computed(() => tiles().length > 0);
    const titleId = `product-suggestions-${this.surface()}`;
    // The relation type is the more specific label when a merchant set
    // one ("Goes well with"); otherwise the strategy that produced it.
    // Keyed by enum, never free text, so the storefront owns the wording.
    const reasonLabel = (reason: RecommendationReason) =>
      reason.relationType ? t(`relation.${reason.relationType}`) : t(`strategy.${reason.strategy}`);
    // Wholesale price hydration — the same client-only swap as
    // Product/Card; the cached, anonymous HTML never carries a
    // per-customer price.
    const { register: registerB2BPrice, pricingOf } = useB2BPricing();
    watch(
      tiles,
      (items) => {
        registerB2BPrice(items.map((tile) => tile.product.id));
      },
      { immediate: true },
    );
    const displayPrice = (product: Product) => pricingOf(product.id, product).price;
    const wasPrice = (product: Product) => pricingOf(product.id, product).wasPrice;
    const announcement = (product: Product) => pricingOf(product.id, product).announcement;
    const perUnit = (product: Product) => pricingOf(product.id, product).perUnit;
    const selectItem = useItemListTracking(
      () => titleId,
      () => 'Product suggestions',
      () => tiles().map((tile) => tile.product),
      () => 0,
      this.listElement,
    );
    return {
      cartEnabled,
      t,
      productUrl,
      productReviewsEnabled,
      $i18n,
      user,
      getFavouriteIdByProductId,
      productName,
      onCardClick,
      tiles,
      hasItems,
      titleId,
      reasonLabel,
      displayPrice,
      wasPrice,
      announcement,
      perUnit,
      selectItem,
    };
  });
}
