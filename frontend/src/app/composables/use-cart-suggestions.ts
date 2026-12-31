import { computed } from '@angular/core';
import { until, useTimeoutFn } from '@core/browser';
import { reactiveState } from '@core/reactivity';
import { PRIVATE_SECTIONS_WITHIN_MS } from '@shared/constants/builder';
import { useCartStore } from '@app/stores/cart';
import { useSuggestionsAnswer } from './use-product-suggestions';
import { useSetupScope } from './use-setup-scope';
import { useStoreFeature } from './use-store-feature';

/**
 * What the suggestions of a saved cart are asked with
 * (`product_suggestions`): the basket's products, or for an empty cart the
 * store-wide answer; nothing while the store has them off. It answers once the
 * cart is read and the first answer is there, so the section comes with the
 * others. When both take longer than a second it is not drawn at all: it would
 * push down what the visitor reads.
 */
export async function useCartSuggestions() {
  const enabled = useStoreFeature('productSuggestions');
  const { cart, loaded, getCartProductIds } = useCartStore();
  const asked = computed(() => {
    if (!enabled() || !loaded()) return undefined;
    return cart()?.items?.length
      ? { surface: 'cart' as const, seedIds: getCartProductIds() }
      : { surface: 'empty_cart' as const };
  });

  const inPageScope = useSetupScope();
  const { isPending: waiting, stop } = useTimeoutFn(() => {}, PRIVATE_SECTIONS_WITHIN_MS);
  const late = until(waiting).toBe(false);
  await Promise.race([until(loaded).toBe(true), late]);
  const surface = asked()?.surface;
  if (waiting() && surface) {
    // It follows the basket, as the strip that reads the same answer does.
    const { answer } = inPageScope(() =>
      useSuggestionsAnswer(reactiveState(surface === 'cart' ? { surface, seedIds: getCartProductIds } : { surface })),
    );
    await Promise.race([answer, late]);
  }
  const inTime = waiting();
  stop();
  return inTime ? asked : computed(() => undefined);
}
