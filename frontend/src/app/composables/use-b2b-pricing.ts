import { computed } from '@angular/core';
import { useState } from '@core/app-context';
import { log } from '@core/log';
import { isServer } from '@core/platform';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import type { B2bPrice } from '@shared/openapi/types.gen';
import { shopperPricing } from '@shared/utils/product-price';
import type { ShopperPricing } from '@shared/utils/product-price';
import { useCartStore } from '@app/stores/cart';
import { $api } from '@app/utils/api';
import { useSameShopper } from './use-same-shopper';
import { useStoreFeature } from './use-store-feature';

/**
 * Client-side wholesale-price hydration.
 *
 * Catalogue HTML and the product API responses are aggressively cached
 * and deliberately anonymous (the anonymous-render contract in
 * app/plugins/setup.ts), so a B2B price must NEVER be server-rendered
 * into them. Instead, product surfaces register the ids they display and this
 * composable batch-fetches the caller's wholesale prices from the uncached,
 * auth-forwarded /api/b2b/prices proxy after hydration:
 *
 * Lifecycle contract:
 * - Registrations are BUFFERED while inactive. On the cached pages the
 * session is restored asynchronously AFTER mount, so dropping early
 * registrations would leave the feature dead on exactly the pages it targets:
 * the `active` watcher replays the buffer instead.
 *  - Prices and the fetched-set are per-IDENTITY: the
 * b2b-pricing.ts plugin resets them on every login/logout/
 *    user switch, so a shared device can never show the previous
 *    customer's tier, and the mounted surfaces are asked for again for
 *    whoever signs in or takes the tab. A lookup's late answer is
 *    dropped (`useSameShopper`).
 *  - Only 404/403 (feature dark / caller not in the program) halt for
 *    the session. A 401 is a transient session race — the ids stay
 *    wanted and re-fetch on the next auth transition.
 *
 * Whether promotions combine with a wholesale price is the store's setting,
 * which the shopper's cart states (`b2bPricing.allowPromotions`). Until they
 * have a cart nothing says so, and the wholesale price is shown: it is never
 * below what the cart charges.
 */

const FLUSH_DELAY_MS = 50;

// Client-only singleton timer: the server never schedules one (register returns
// there), so module state is safe here.
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function pricesState() {
  return useState<Record<number, B2bPrice>>('b2b-prices', () => ({}));
}
function fetchedState() {
  return useState<Record<number, boolean>>('b2b-prices-fetched', () => ({}));
}
function haltedState() {
  return useState<boolean>('b2b-prices-halted', () => false);
}
function wantedState() {
  // Survives identity resets on purpose: it is WHAT the mounted
  // surfaces display, not WHO is looking.
  return useState<Record<number, boolean>>('b2b-prices-wanted', () => ({}));
}

/**
 * Reset the per-identity state (called by plugins/b2b-pricing.ts on every auth transition). `wanted` is kept: the next
 * activation re-fetches it under the new identity.
 */
export function resetB2BPricing(): void {
  pricesState().set({});
  fetchedState().set({});
  haltedState().set(false);
}

export function useB2BPricing() {
  const { loggedIn, user } = useUserSession();
  const askedByShopper = useSameShopper();
  const wholesaleEnabled = useStoreFeature('wholesale');
  const { cart } = useCartStore();

  const prices = pricesState();
  const wanted = wantedState();
  const fetched = fetchedState();
  const halted = haltedState();

  const active = computed(() => loggedIn() && wholesaleEnabled() && !halted());

  async function flush(): Promise<void> {
    flushTimer = null;
    if (!active()) {
      return;
    }
    const ids = Object.keys(wanted())
      .map(Number)
      .filter((id) => !fetched()[id]);
    if (ids.length === 0) {
      return;
    }
    const sameShopper = askedByShopper();
    for (const id of ids) {
      fetched()[id] = true;
    }
    try {
      const rows = await $api('/api/b2b/prices', {
        query: { ids: ids.join(',') },
      });
      if (!sameShopper()) {
        return;
      }
      for (const row of rows ?? []) {
        prices()[row.productId] = row;
      }
    } catch (error) {
      if (!sameShopper()) {
        return;
      }
      const status = (error as { status?: number })?.status;
      if (status === 404 || status === 403) {
        // Feature dark or caller outside the program — stop asking
        // for the rest of the session.
        halted.set(true);
      }
      // Transient failures (401 session race, network): un-mark so the
      // next registration or auth transition retries — never hot-loop.
      for (const id of ids) {
        fetched()[id] = false;
      }
      log.warn({ tag: 'b2b-pricing', message: 'price hydration failed' });
    }
  }

  function scheduleFlush(): void {
    if (isServer || flushTimer) {
      return;
    }
    flushTimer = setTimeout(() => {
      void flush();
    }, FLUSH_DELAY_MS);
  }

  function register(productIds: number | number[]): void {
    if (isServer) {
      return;
    }
    const list = Array.isArray(productIds) ? productIds : [productIds];
    for (const id of list) {
      if (id && !wanted()[id]) {
        wanted()[id] = true;
      }
    }
    if (active()) {
      scheduleFlush();
    }
  }

  // Late activation (session restored after mount on cached pages, or a
  // login without navigation), or another customer taking the tab without a
  // sign-out: replay everything the mounted surfaces already asked for. The
  // flush waits on a timer, so the plugin's reset of the previous shopper's
  // state has landed by then.
  watch([active, () => user()?.id], ([isActive]) => {
    if (isActive) {
      scheduleFlush();
    }
  });

  function priceFor(productId: number | undefined): B2bPrice | undefined {
    // The active guard is defense in depth for the logout window
    // before the identity plugin's reset lands.
    if (!productId || !active()) {
      return undefined;
    }
    return prices()[productId];
  }

  /** Whether this shopper has a wholesale price of the product. */
  const isWholesale = (productId: number) => priceFor(productId) !== undefined;

  const promotionsCombine = () => cart()?.b2bPricing?.allowPromotions === true;

  /** What this shopper pays for *product*, and what to say beside it. */
  function pricingOf<F extends number | null | undefined>(
    productId: number | undefined,
    product: Parameters<typeof shopperPricing<F>>[0],
  ): ShopperPricing<F> {
    return shopperPricing(product, priceFor(productId), promotionsCombine());
  }

  return {
    active,
    register,
    isWholesale,
    pricingOf,
  };
}
