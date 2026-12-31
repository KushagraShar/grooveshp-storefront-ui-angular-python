import { computed, signal } from '@angular/core';
import { onDestroy, onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { useRoute } from '@core/routing/router';
import { $api } from '@app/utils/api';

/**
 * Where a gift-card payment lands (`/gift-cards/success?purchase=<uuid>`):
 * the purchase's state, polled until the provider's webhook settles it.
 * A landing without a purchase is a failed one, and asks Django nothing.
 *
 * Shared by every drawing of the page
 * (`components/storefront/gift-cards-success.ts` and the webside copy). Call it
 * in the body's `asyncSetup`.
 */
export type GiftCardPurchaseStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED' | 'UNKNOWN';

// The Viva redirect races the provider webhook — poll until the
// purchase flips PAID/FAILED/CANCELED, then stop. After the attempt
// budget the page says "still processing": the webhook WILL settle it
// and the buyer gets the receipt and delivery emails anyway.
const MAX_ATTEMPTS = 20;
const POLL_INTERVAL_MS = 3000;

export function useGiftCardPurchaseStatus() {
  const route = useRoute();

  const purchaseUuid = computed(() => (typeof route.query.purchase === 'string' ? route.query.purchase : null));

  const status = signal<GiftCardPurchaseStatus>(purchaseUuid() ? 'PENDING' : 'UNKNOWN');
  const attempts = signal(0);
  const isActive = signal(true);
  /** Still pending once the polling budget is spent. */
  const timedOut = computed(() => status() === 'PENDING' && attempts() >= MAX_ATTEMPTS);

  const poll = async () => {
    if (!purchaseUuid() || !isActive()) return;
    try {
      const response = await $api<{ purchaseUuid: string; status: string }>('/api/giftcard/purchase-status', {
        query: { uuid: purchaseUuid()! },
      });
      const next = response.status?.toUpperCase();
      if (next === 'PAID' || next === 'FAILED' || next === 'CANCELED') {
        status.set(next);
        return;
      }
    } catch (error) {
      log.warn({ tag: 'giftcard', message: 'purchase-status poll failed', error });
    }
    attempts.update((n) => n + 1);
    if (attempts() < MAX_ATTEMPTS && isActive()) {
      setTimeout(poll, POLL_INTERVAL_MS);
    }
  };

  onMounted(() => {
    if (purchaseUuid()) poll();
  });

  onDestroy(() => {
    isActive.set(false);
  });

  return { status, timedOut };
}
