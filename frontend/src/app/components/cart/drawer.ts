import { Component, computed, ElementRef, viewChild } from '@angular/core';
import { countTo } from '@core/collections';
import { useLocalePath } from '@core/i18n';
import { reactiveState, watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiDynamic } from '@ui/core/dynamic';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiSlideover } from '@ui/slideover/slideover';
import type { Product } from '@shared/openapi/types.gen';
import { ButtonProductAddToCart } from '@app/components/button/product/add-to-cart';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ShippingFreeShippingNotice } from '@app/components/shipping/free-shipping-notice';
import { useB2BPricing } from '@app/composables/use-b2b-pricing';
import { useCartDrawer } from '@app/composables/use-cart-drawer';
import { useCartShippingFrom } from '@app/composables/use-cart-shipping-from';
import { useFreshCart } from '@app/composables/use-fresh-cart';
import { useProductSuggestions } from '@app/composables/use-product-suggestions';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useCartStore } from '@app/stores/cart';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './drawer.i18n';
import { CartItemCard } from './item-card';
import { CartLineProblem } from './line-problem';

/** At most two suggestions: the drawer is a glance, the cart page has the strip. */
const SUGGESTION_LIMIT = 2;

/**
 * The cart drawer, as the boards draw it: a slideover on a desktop, a
 * bottom sheet on a phone (`useCartDrawer().desktop`). "Cart {n}", the
 * line just added when an add opened it, the free-delivery meter, the
 * lines as compact rows, a "finishing touch" the engine suggests for the
 * basket, and the subtotal after offers, what delivery costs from while the
 * cart does not ship free (`useCartShippingFrom`), with "View cart" and
 * "Checkout".
 *
 * Every design's cart: mounted by the layout (`Cart/DrawerHost`) once it is
 * first opened, so a page nobody opens a cart on never loads it. The
 * suggestions need the `productSuggestions` store feature, like the cart
 * page's, and the store's `cartDrawerSuggestions` preference (webside keeps
 * its drawer to the cart's own lines); they are asked for only while the
 * drawer is open.
 */
@Component({
  selector: 'app-cart-drawer',
  imports: [
    ButtonProductAddToCart,
    CartItemCard,
    CartLineProblem,
    ImgWithFallback,
    ProductPricePerUnit,
    ShippingFreeShippingNotice,
    UiAlert,
    UiButton,
    UiDynamic,
    UiSkeleton,
  ],
  host: { 'data-host': '' },
  templateUrl: './drawer.html',
})
export class CartDrawer {
  protected readonly countTo = countTo;

  protected readonly i18n = useStoreI18n('components/Cart/Drawer', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly cartDrawer = useCartDrawer();
  protected readonly cartStore = useCartStore();
  private readonly suggestionsFeature = useStoreFeature('productSuggestions');
  private readonly suggestionsInDrawer = useStorePreference('cartDrawerSuggestions');
  private readonly suggestionsEnabled = computed(() => this.suggestionsFeature() && this.suggestionsInDrawer());
  protected readonly items = computed(() => this.cartStore.cart()?.items ?? []);
  protected readonly count = computed(() => Number(this.cartStore.cart()?.totalItems ?? 0));

  /** The subtotal after the cart's offers, as checkout starts from it. */
  protected readonly subtotal = computed(() => this.cartStore.cart()?.payableTotal ?? 0);

  // "Μεταφορικά από X" while the cart does not ship free.
  protected readonly cartShippingFrom = useCartShippingFrom();

  protected readonly appliedNote = computed(() => {
    const codes = this.cartStore.cart()?.appliedCouponCodes ?? [];
    const gifts = (this.cartStore.cart()?.promotionGiftItems ?? []).length > 0;
    if (codes.length && gifts) return this.i18n.t('applied.code_and_gift', { codes: codes.join(', ') });
    if (codes.length) return this.i18n.t('applied.code', { codes: codes.join(', ') });
    if (gifts) return this.i18n.t('applied.gift');
    if ((this.cartStore.cart()?.promotionDiscount ?? 0) > 0) return this.i18n.t('applied.offers');
    return '';
  });

  private readonly suggestionStrip = viewChild<ElementRef<HTMLElement>>('suggestionStripRef');

  protected readonly productSuggestions = useProductSuggestions(
    reactiveState({
      surface: 'cart' as const,
      limit: SUGGESTION_LIMIT,
      seedIds: this.cartStore.getCartProductIds,
      enabled: computed(() => this.cartDrawer.open() && this.suggestionsEnabled()),
    }),
    this.suggestionStrip,
  );

  protected readonly suggestions = computed(() =>
    (this.productSuggestions.data()?.items ?? []).map((item) => item.product),
  );

  // Wholesale price hydration, as on every strip: the answer is cached and
  // anonymous, so a wholesale price is swapped in on the client.
  private readonly b2BPricing = useB2BPricing();

  protected readonly priceOf = (product: Product) => this.b2BPricing.pricingOf(product.id, product).price;
  protected readonly perUnitOf = (product: Product) => this.b2BPricing.pricingOf(product.id, product).perUnit;
  protected readonly nameOf = (product: Product) => extractTranslated(product, 'name', this.i18n.locale()) ?? '';

  // "View cart", "Checkout" and a product link all navigate; the drawer
  // would otherwise stay open over the next page.
  private readonly route = useRoute();

  protected readonly UiSlideover = UiSlideover;
  protected readonly UiDrawer = UiDrawer;

  constructor() {
    useFreshCart({ shown: this.cartDrawer.open, justRead: () => this.cartDrawer.added() !== null });
    watch(
      this.suggestions,
      (products) => {
        this.b2BPricing.register(products.map((product) => product.id));
      },
      { immediate: true },
    );
    watch(
      () => this.route.fullPath,
      () => this.cartDrawer.close(),
    );
  }
}
