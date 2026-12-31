import { computed } from '@angular/core';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import type { ListMyOrdersResponse } from '@shared/openapi/types.gen';
import { pageOfQuery } from '@app/utils/page-link';
import { useApi } from './use-api';

/**
 * The shopper's orders, a page at a time, apart from their drawing
 * (`Storefront/Account/Orders` and the tenants' own). The page is the
 * route's `?page=`; `ordering` is a getter for what the drawing lets the
 * shopper sort by (Django's `ordering`), and the list reloads as either
 * changes. Call it where `await` is allowed: the list is read before it
 * returns.
 */
export async function useMyOrdersPage(options: { pageSize: number; ordering: MaybeSignal<string> }) {
  const route = useRoute();

  const page = computed(() => pageOfQuery(route.query));

  const {
    data: orders,
    status,
    error,
    refresh,
  } = await useApi<ListMyOrdersResponse>('/api/orders/my-orders', {
    method: 'GET',
    query: { page, pageSize: options.pageSize, ordering: computed(() => toValue(options.ordering)) },
  });

  return { orders, status, error, refresh, page };
}
