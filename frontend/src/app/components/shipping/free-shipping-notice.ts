import { booleanAttribute, Component, computed, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { TranslatedText } from '@core/translated-text';
import { UiSlot } from '@ui/core/slot';
import { UiProgress } from '@ui/progress/progress';
import { useFreeShippingInfo } from '@app/composables/use-free-shipping-info';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { MESSAGES } from './free-shipping-notice.i18n';

/**
 * How far the shopper's cart is from free delivery, as a line of copy
 * over a meter — on the product page, the cart drawer and the cart page.
 *
 * The distance is the cart's own `freeShippingProgress`: Django weighs
 * every route checkout would honour (a carrier's threshold, a
 * free-shipping promotion, a promotion's coupon) and sends the cheapest,
 * so this line and checkout cannot disagree, and the free-shipping offer
 * is not told a second time as a teaser (`getOfferNearMisses`). No
 * carrier is named: the shopper picks one in checkout.
 *
 * A visitor with no cart yet (the product page) is told the store's own
 * threshold, `useFreeShippingInfo()`'s `minThreshold`, which is what
 * Django's progress says of an empty cart (nothing of the way). The cart is
 * per visitor: on a cached page the server draws the store's threshold, and
 * the cart's distance takes its place in the browser. There a caller sets
 * `keepRoom`, so a cart with no route to free delivery leaves the notice's
 * place empty instead of moving what stands under it.
 *
 * The meter is the route's own `progress`, a ratio from 0 to 1 that Django
 * sends for every route (an amount, a promotion's minimum subtotal or its
 * minimum quantity; 1 once free): nothing is worked out here.
 */
@Component({
  selector: 'app-shipping-free-shipping-notice',
  imports: [TranslatedText, UiProgress, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './free-shipping-notice.html',
})
export class ShippingFreeShippingNotice {
  /** Whether the notice's place stays when the cart that arrives has nothing to say. */
  readonly keepRoom = input(false, { transform: booleanAttribute });

  protected readonly state = asyncSetup(async () => {
    const i18n = useStoreI18n('components/Shipping/FreeShippingNotice', MESSAGES);
    const { t, n } = i18n;
    const { cart } = useCartStore();
    const { data, pending, error } = await useFreeShippingInfo();
    /** The store's promise to a visitor without a cart: all of the threshold to go. */
    const storeThreshold = computed(() => data()?.minThreshold ?? 0);
    const standing = computed(() => {
      if (pending() || error() || storeThreshold() <= 0) return null;
      return {
        free: false,
        remainingAmount: storeThreshold(),
        remainingQuantity: null,
        threshold: storeThreshold(),
        progress: 0,
      };
    });
    /** The cart has no route to free delivery: there is nothing to say of it. */
    const silent = computed(() => cart() !== null && cart()!.freeShippingProgress === null);
    const progress = computed(() => {
      if (silent()) return this.keepRoom() ? standing() : null;
      return cart() ? cart()!.freeShippingProgress : standing();
    });
    return { i18n, t, n, silent, progress };
  });
}
