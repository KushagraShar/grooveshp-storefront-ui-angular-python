import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { countTo } from '@core/collections';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { onMounted, useMounted } from '@core/lifecycle';
import { hasChanged, watch } from '@core/reactivity';
import { useRoute, useRouter } from '@core/routing/router';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useToast } from '@ui/toast/use-toast';
import type { CartItem } from '@shared/openapi/types.gen';
import { CartExtras } from '@app/components/cart/extras';
import { CartLineProblem } from '@app/components/cart/line-problem';
import { CartProblems } from '@app/components/cart/problems';
import { CheckoutDeliveryAndPayment } from '@app/components/checkout/delivery-and-payment';
import { OrderAwaitingPaymentReminder } from '@app/components/order/awaiting-payment-reminder';
import { WebsideCartActionBar } from '@app/components/variants/webside/cart/action-bar';
import { WebsideCartItemCard } from '@app/components/variants/webside/cart/item-card';
import { WebsideCheckoutCouponInput } from '@app/components/variants/webside/checkout/coupon-input';
import { WebsideCheckoutGiftItem } from '@app/components/variants/webside/checkout/gift-item';
import { WebsideEmptyState } from '@app/components/variants/webside/empty/state';
import { WebsideOffersProductChip } from '@app/components/variants/webside/offers/product-chip';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { WebsideProductSuggestions } from '@app/components/variants/webside/product/suggestions';
import { WebsideShippingFreeShippingNotice } from '@app/components/variants/webside/shipping/free-shipping-notice';
import { useCartShippingFrom } from '@app/composables/use-cart-shipping-from';
import { useTrailAtTop } from '@app/composables/use-page-trail';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTrackViewCart } from '@app/composables/use-track-view-cart';
import { useCartStore } from '@app/stores/cart';
import { cartLineProblem } from '@app/utils/cart-problems';
import type { ElementGroupProps } from '@app/utils/element-types';
import { MESSAGES } from './cart.i18n';

/** Reward products shown per near-miss teaser; the teaser is a nudge, not a listing. */
const NEAR_MISS_REWARD_CHIPS = 3;

const summaryCardUI = {
  root: 'p-2',
};

/** The cart's working part (`cart_main`), all of it always drawn. */
@Component({
  selector: 'app-webside-storefront-cart',
  imports: [
    CartExtras,
    CartLineProblem,
    CartProblems,
    CheckoutDeliveryAndPayment,
    OrderAwaitingPaymentReminder,
    UiAlert,
    UiBadge,
    UiBreadcrumb,
    UiButton,
    UiCard,
    UiIcon,
    UiSeparator,
    UiSkeleton,
    UiSlot,
    WebsideCartActionBar,
    WebsideCartItemCard,
    WebsideCheckoutCouponInput,
    WebsideCheckoutGiftItem,
    WebsideEmptyState,
    WebsideOffersProductChip,
    WebsidePageWrapper,
    WebsideProductSuggestions,
    WebsideShippingFreeShippingNotice,
  ],
  host: { 'data-host': '' },
  templateUrl: './cart.html',
})
export class WebsideStorefrontCart {
  /** The store saved the page: the suggestions are one of its sections, below this. */
  readonly saved = input(false, { transform: booleanAttribute });

  /** The open slot under the lines (`cart_main`'s `static`): the elements a merchant added. */
  readonly extras = input<ElementGroupProps>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly countTo = countTo;
  protected readonly Number = Number;
  protected readonly cx = cx;

  protected readonly mounted = useMounted();

  protected readonly NEAR_MISS_REWARD_CHIPS = NEAR_MISS_REWARD_CHIPS;
  protected readonly summaryCardUI = summaryCardUI;

  protected readonly cartStore = useCartStore();
  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Cart', MESSAGES);
  protected readonly nuxtApp = useApp();

  // The delivery row: "Δωρεάν" once delivery costs nothing, "από X" until then.
  protected readonly cartShippingFrom = useCartShippingFrom();

  // Cross-sell strip. It asks the engine, seeded with every basket line, when
  // it scrolls into view (the cart payload carries no suggestions). An empty
  // cart has no line to seed from: its strip fetches the store-wide
  // ``empty_cart`` answer.
  protected readonly suggestionsEnabled = useStoreFeature('productSuggestions');
  protected readonly suggestionsChanged = hasChanged(this.cartStore.getCartProductIds);

  // A recovery link forwards here with ``?recovered=1``, or ``merged`` when
  // products of the saved cart were added to the ones the shopper already had.
  // We surface a one-shot welcome banner so the shopper sees affirmation
  // that their cart was preserved (stock reservations are NOT restored —
  // items may have sold out in the interim, which the existing
  // ``hasProblems`` alert below will flag naturally).
  //
  // Only render once the cart has loaded AND has at least one item —
  // otherwise the "we kept your cart" copy is actively misleading for
  // shoppers whose cart was emptied between email send and click. Once
  // shown, we strip the ``recovered`` query param from the URL so a
  // subsequent back-nav or reload doesn't re-trigger the banner.
  private readonly route = useRoute();

  private readonly router = useRouter();
  private readonly recovered = this.route.query.recovered;
  protected readonly wasRecovered = signal(this.recovered === '1' || this.recovered === 'merged');
  protected readonly recoveredDescription =
    this.recovered === 'merged' ? 'recovered.merged_description' : 'recovered.description';

  protected readonly showRecoveredBanner = computed(
    () => this.wasRecovered() && !this.cartStore.pending() && (this.cartStore.cart()?.items?.length ?? 0) > 0,
  );

  // No `PageTrail` around it: the marks a slot leaves would be the only change to a cart nobody saved.
  protected readonly trailAtTop = useTrailAtTop();

  protected readonly breadcrumb = computed(() => [
    {
      label: this.i18n.t('home'),
      to: this.localePath('index'),
      icon: 'i-heroicons-home',
    },
    {
      label: this.i18n.t('shopping_cart'),
      to: this.localePath('cart'),
      icon: 'i-heroicons-shopping-cart',
    },
  ]);

  // What the shopper pays for the lines: the summary's total and the phone
  // bar's.
  protected readonly total = computed(() => this.cartStore.cart()?.payableTotal ?? 0);

  protected readonly mainCardUI = (cartItem?: CartItem) => ({
    root: `w-full p-4 ${cartItem && cartLineProblem(cartItem) ? 'bg-primary-50 dark:bg-primary-900' : ''}`,
    body: 'p-0 sm:p-0',
  });

  constructor() {
    useTrackViewCart();
    // Immediate, in the browser only: the cart is usually loaded before the page
    // mounts, and a replace while the server renders would be a redirect.
    onMounted(() => {
      watch(
        this.showRecoveredBanner,
        (isShown) => {
          if (!isShown) return;
          // Fire-and-forget: removing the query param is a nice-to-have for
          // back-nav; blocking the banner render on it would be a regression.
          this.router.replace({ query: { ...this.route.query, recovered: undefined } }).catch(() => {});
        },
        { immediate: true },
      );
    });
    // The Viva return route forwards here with ``?paymentError=<code>``
    // when it cannot resolve the post-payment redirect to an order
    // (garbage/forged params). Surface a toast instead of dropping the
    // shopper silently — /checkout can't host this feedback because its
    // empty-cart middleware bounces to the homepage before any toast
    // renders.
    onMounted(() => {
      if (!this.route.query.paymentError) return;
      const toast = useToast();
      toast.add({
        title: this.i18n.t('payment_lookup_failed_title'),
        description: this.i18n.t('payment_lookup_failed_description'),
        color: 'error',
      });
      this.router.replace({ query: { ...this.route.query, paymentError: undefined } }).catch(() => {});
    });
    // Without a page-level title, setupPageHeader() falls back to the
    // raw appTitle, which the siteName template then pads with
    // " - <siteName>" on top, producing a duplicated brand suffix.
    // Set a proper cart title so the document title reads
    // "Καλάθι Αγορών - <siteName>".
    useSeoMeta({
      title: () => this.i18n.t('shopping_cart'),
    });
  }
}
