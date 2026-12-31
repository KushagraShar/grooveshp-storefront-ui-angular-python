import { signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { createSharedComposable, useDocumentVisibility } from '@core/browser';
import { onDestroy } from '@core/lifecycle';
import { isServer } from '@core/platform';
import { watch } from '@core/reactivity';
import { useCartStore } from '@app/stores/cart';
import { usePrivatePreview } from './use-builder-canvas';

/** The carts on screen, by the place that shows each: one read serves them all when the tab is shown again. */
const useCartsOnScreen = createSharedComposable(() => {
  const places = new Set<symbol>();
  const tab = useDocumentVisibility();
  watch(tab, (state) => {
    if (state === 'visible' && places.size > 0) void useCartStore().refreshCart();
  });
  return { places, tab };
});

/**
 * Keeps the cart a page shows as Django has it now. What the store holds is the
 * answer to the last read or change, and units another cart holds come back by
 * themselves: the cart is read again whenever it comes on screen (its page is
 * opened, its drawer slides in) and when the tab is shown again meanwhile, once
 * however many places show it.
 *
 * Not for the first page of a visit, whose cart came with it and is read again
 * once the page is live (`plugins/setup.ts`), nor in the editor's preview, whose
 * cart is a sample.
 */
export function useFreshCart(
  options: {
    /** Whether the cart is on screen; a page that shows nothing else leaves it out. */
    shown?: Signal<boolean>;
    /** Whether what brought it on screen had Django's answer: a change of the cart, the checkout's own look at it. */
    justRead?: () => boolean;
  } = {},
) {
  if (isServer || usePrivatePreview()) return;

  const { shown = signal(true), justRead = () => false } = options;
  const cameWithThePage = useApp().isHydrating;
  const { places, tab } = useCartsOnScreen();
  const place = Symbol('cart');

  watch(
    shown,
    (isShown, before) => {
      if (!isShown) {
        places.delete(place);
        return;
      }
      places.add(place);
      const first = before === undefined;
      // Opened in a tab nobody looks at, it is read as the tab is shown.
      if (tab() !== 'visible' || (first && cameWithThePage) || justRead()) return;
      void useCartStore().refreshCart();
    },
    { immediate: true },
  );
  onDestroy(() => places.delete(place));
}
