import { Component, computed, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiSlot } from '@ui/core/slot';
import { UiProgress } from '@ui/progress/progress';
import type { Cart } from '@shared/openapi/types.gen';
import { useFreeShippingInfo } from '@app/composables/use-free-shipping-info';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './free-shipping-notice.i18n';

/**
 * "Δωρεάν μεταφορικά άνω των X €" notice for the PDP and cart summary.
 *
 * On the cart page it tells the cart's own `freeShippingProgress`:
 * Django's cheapest route to free delivery (a carrier's threshold or a
 * free-shipping offer), judged by the rules checkout prices delivery
 * with, so the line cannot promise what checkout will not give and the
 * offer is not told a second time as a teaser (`getOfferNearMisses`).
 *   - progress.free                → "Free shipping unlocked"
 *   - progress.remainingAmount     → "Add Y € for free shipping"
 *   - progress.remainingQuantity   → "Add N more items for free shipping"
 *   - progress null                → nothing: the cart has no route
 *
 * Each of those three draws one meter from the route's own `progress`, the
 * 0..1 ratio Django sends for every route (1 once free): nothing is worked
 * out here. The standing promise below has no route, so no meter.
 *
 * On the PDP (no `progress` passed) it is the store's standing promise,
 * `useFreeShippingInfo()`'s `minThreshold` — the earliest subtotal at
 * which at least one carrier ships free: "Free shipping over X €". No
 * carrier is named: the shopper picks one in checkout.
 */
@Component({
  selector: 'app-webside-shipping-free-shipping-notice',
  imports: [UiAlert, UiProgress, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './free-shipping-notice.html',
})
export class WebsideShippingFreeShippingNotice {
  /**
   * The cart's `freeShippingProgress`. Omit on the PDP, which has no
   * cart context; `null` means the cart has no route to free shipping.
   */
  readonly progress = input<Cart['freeShippingProgress']>();

  protected readonly state = asyncSetup(async () => {
    const { t, n } = useStoreI18n('components/variants/webside/Shipping/FreeShippingNotice', MESSAGES);
    const { data, pending, error } = await useFreeShippingInfo();
    const minThreshold = computed(() => data()?.minThreshold ?? null);
    const state = computed<'idle' | 'progress' | 'quantity' | 'qualified' | null>(() => {
      const progress = this.progress();
      if (progress === undefined) {
        if (pending() || error()) return null;
        return minThreshold() != null && minThreshold()! > 0 ? 'idle' : null;
      }
      if (progress === null) return null;
      if (progress.free) return 'qualified';
      if (progress.remainingAmount !== null) return 'progress';
      if (progress.remainingQuantity !== null) return 'quantity';
      return null;
    });
    const title = computed(() => {
      switch (state()) {
        case 'qualified':
          return t('qualified');
        case 'progress':
          return t('progress', { amount: n(this.progress()?.remainingAmount ?? 0, 'currency') });
        case 'quantity': {
          const count = this.progress()?.remainingQuantity ?? 0;
          return t('progress_quantity', { count }, count);
        }
        default:
          return t('idle', { amount: n(minThreshold() ?? 0, 'currency') });
      }
    });
    const icon = computed(() => (state() === 'qualified' ? 'i-heroicons-check-badge' : 'i-heroicons-truck'));
    const color = computed<'success' | 'info'>(() => (state() === 'qualified' ? 'success' : 'info'));
    return { t, state, title, icon, color };
  });
}
