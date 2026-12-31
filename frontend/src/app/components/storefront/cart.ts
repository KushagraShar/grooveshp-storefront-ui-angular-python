import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { onMounted, useMounted } from '@core/lifecycle';
import { hasChanged, watch } from '@core/reactivity';
import { useRoute, useRouter } from '@core/routing/router';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiModal } from '@ui/modal/modal';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useToast } from '@ui/toast/use-toast';
import { CartActionBar } from '@app/components/cart/action-bar';
import { CartBanners } from '@app/components/cart/banners';
import { CartExtras } from '@app/components/cart/extras';
import { CartItemCard } from '@app/components/cart/item-card';
import { CartLineProblem } from '@app/components/cart/line-problem';
import { CartProblems } from '@app/components/cart/problems';
import { CartSummary } from '@app/components/cart/summary';
import { EmptyState } from '@app/components/empty/state';
import { OrderAwaitingPaymentReminder } from '@app/components/order/awaiting-payment-reminder';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { ProductSuggestions } from '@app/components/product/suggestions';
import { useApiError } from '@app/composables/use-api-error';
import { useTrailAtTop } from '@app/composables/use-page-trail';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTrackViewCart } from '@app/composables/use-track-view-cart';
import { useCartStore } from '@app/stores/cart';
import type { ElementGroupProps } from '@app/utils/element-types';
import { MESSAGES } from './cart.i18n';

/** The cart's working part (`cart_main`), all of it always drawn. */
@Component({
  selector: 'app-storefront-cart',
  imports: [
    CartActionBar,
    CartBanners,
    CartExtras,
    CartItemCard,
    CartLineProblem,
    CartProblems,
    CartSummary,
    EmptyState,
    OrderAwaitingPaymentReminder,
    PageBreadcrumb,
    ProductSuggestions,
    UiAlert,
    UiAttrs,
    UiButton,
    UiContainer,
    UiIcon,
    UiModal,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './cart.html',
})
export class StorefrontCart {
  /** The store saved the page: the suggestions are one of its sections, below this. */
  readonly saved = input(false, { transform: booleanAttribute });

  /** The open slot under the lines (`cart_main`'s `static`): the elements a merchant added. */
  readonly extras = input<ElementGroupProps>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;

  protected readonly mounted = useMounted();
  protected readonly cartStore = useCartStore();
  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/Storefront/Cart', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();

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

  protected readonly breadcrumb = computed(() => [{ label: this.i18n.t('shopping_cart') }]);

  // Free delivery: the cart's own progress, Django's cheapest route to it.
  protected readonly freeDeliveryUnlocked = computed(() => this.cartStore.cart()?.freeShippingProgress?.free === true);

  protected readonly total = computed(() => this.cartStore.cart()?.payableTotal ?? 0);
  protected readonly isConfirmingClear = signal(false);
  protected readonly clearing = signal(false);

  protected readonly onClearCart = async () => {
    this.clearing.set(true);
    try {
      await this.cartStore.clearCart();
      this.isConfirmingClear.set(false);
    } catch (error) {
      this.apiError.notify('Cart:1', error, { title: this.i18n.t('clear.error_title') });
    } finally {
      this.clearing.set(false);
    }
  };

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
      this.toast.add({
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
