import { computed, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import type { OrderDetail } from '@shared/openapi/types.gen';
import { wasRefused } from '@app/utils/api-error';
import { useApi } from './use-api';

/**
 * The order the account's order page shows (`/account/orders/<id>`), apart
 * from its drawing (`Storefront/Account/OrderDetail` and the tenants' own):
 * the route's order id, and the order as Django holds it, in the page's
 * language. `refresh` reads it again after a change (a cancellation, a
 * payment refused); a read that fails leaves the order as it was, and
 * `stale` says so. One that never got an answer in the first place is
 * `stillChecking`, not a missing order.
 * Call it where `await` is allowed: the order is read before it returns.
 */
export async function useOrderDetail() {
  const route = useRoute();
  const { locale } = useApp().$i18n;
  const orderId = 'id' in route.params ? route.params.id : undefined;

  const request = useApi<OrderDetail>(`/api/orders/${orderId}`, {
    key: `order${orderId}`,
    method: 'GET',
    query: { languageCode: locale },
  });

  // The last order Django gave: `useApi` empties its data when a read
  // fails, which took the whole page down after a refresh that failed.
  // Registered before the first await, so it belongs to the page, and
  // `sync`: on the server any other immediate watcher stops right after its
  // first run, before the read below fills the data, and the page would render
  // without its order.
  const order = signal<OrderDetail | undefined>(undefined);
  watch(
    request.data,
    (value) => {
      if (value) order.set(value);
    },
    { immediate: true, flush: 'sync' },
  );

  const { refresh, error } = await request;

  /** The last read failed: the page shows the order as it was before it. */
  const stale = computed(() => Boolean(error() && order()));

  const stillChecking = computed(() => Boolean(error() && !order()) && !wasRefused(error()));

  return { orderId, order, refresh, stale, stillChecking };
}
