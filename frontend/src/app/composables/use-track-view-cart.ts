import { signal } from '@angular/core';
import { useI18n } from '@core/i18n';
import { log } from '@core/log';
import { isServer } from '@core/platform';
import { watch } from '@core/reactivity';
import { useCartStore } from '@app/stores/cart';
import { cartGa4Items } from '@app/utils/checkout-analytics';
import { useGA4 } from './use-ga4';

/**
 * GA4 `view_cart` fired once when the cart page mounts and the cart has
 * finished loading with at least one item. Browser-only event with no
 * Meta equivalent in the standard funnel — Meta uses PageView for cart
 * attribution and reserves explicit cart events for AddToCart only.
 *
 * Shared by every drawing of the cart page (`components/storefront/cart.ts` and
 * `components/variants/webside/storefront/cart.ts`).
 */
export function useTrackViewCart() {
  const { cart, pending } = useCartStore();
  const { locale } = useI18n();
  const ga4 = useGA4();
  const fired = signal(false);

  watch(
    [pending, () => cart()?.items?.length ?? 0],
    ([isPending, count]) => {
      if (isServer) return;
      if (isPending || count === 0 || fired()) return;
      try {
        ga4.trackViewCart({
          currency: cart()?.currency ?? 'EUR',
          value: Number(cart()?.totalPrice ?? 0),
          items: cartGa4Items(cart(), locale()),
        });
        fired.set(true);
      } catch (pixelErr) {
        log.warn('cart:ga4ViewCart', String((pixelErr as Error)?.message ?? pixelErr));
      }
    },
    { immediate: true },
  );
}
