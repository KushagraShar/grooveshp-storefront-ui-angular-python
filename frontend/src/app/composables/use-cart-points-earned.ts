import { computed, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { useCartStore } from '@app/stores/cart';
import { useLoyalty } from './use-loyalty';
import { useStoreFeature } from './use-store-feature';

/**
 * The loyalty points the cart will earn, apart from its drawing
 * (`Checkout/PointsEarned` and the tenants' own): each distinct product's
 * points, read in one request and totalled by quantity.
 *
 * Asked only for a signed-in shopper of a store whose programme is on
 * (`shouldFetch`), and never for a wholesale cart outside the programme
 * (Django awards a B2B cart nothing unless the merchant opts it in,
 * `allowLoyalty`), so the line never promises points that are not
 * granted. Read again whenever the cart's set of products changes; a
 * quantity only re-totals, since a product's points are per unit.
 * `shouldShow` is false while loading, after a failed read, and for a
 * total of zero.
 */
export function useCartPointsEarned() {
  const { loggedIn } = useUserSession();
  const { cart, getCartItems } = useCartStore();
  const loyalty = useLoyalty();
  const loyaltyEnabled = useStoreFeature('loyalty');

  const b2bSuppressesLoyalty = computed(() => {
    const b2b = cart()?.b2bPricing;
    return Boolean(b2b?.applied) && !b2b?.allowLoyalty;
  });

  const pointsPerProduct = signal<Map<number, number>>(new Map());
  const loading = signal(false);
  const hasError = signal(false);

  const shouldFetch = computed(() => loggedIn() && loyaltyEnabled() && !b2bSuppressesLoyalty());

  const totalPointsEarned = computed(() => {
    let total = 0;
    for (const item of getCartItems()) {
      const points = pointsPerProduct().get(item.product.id) ?? 0;
      total += points * (item.quantity || 1);
    }
    return total;
  });

  const shouldShow = computed(() => shouldFetch() && !loading() && !hasError() && totalPointsEarned() > 0);

  async function fetchAllProductPoints() {
    if (!shouldFetch() || getCartItems().length === 0) return;

    loading.set(true);
    hasError.set(false);

    try {
      const uniqueProductIds = [...new Set(getCartItems().map((item) => item.product.id))];
      pointsPerProduct.set(await loyalty.fetchPointsPerProduct(uniqueProductIds));
    } catch {
      hasError.set(true);
    } finally {
      loading.set(false);
    }
  }

  watch(
    [shouldFetch, () => [...new Set(getCartItems().map((item) => item.product.id))].sort((a, b) => a - b).join(',')],
    () => {
      fetchAllProductPoints();
    },
    { immediate: true },
  );

  return { shouldFetch, loading, totalPointsEarned, shouldShow };
}
