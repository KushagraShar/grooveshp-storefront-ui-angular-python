import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute, useRouter } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSelect } from '@ui/select/select';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { Order } from '@shared/openapi/types.gen';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { OrderStatusBadge } from '@app/components/order/status-badge';
import { OrderThumbs } from '@app/components/order/thumbs';
import { ShopTime } from '@app/components/shop-time';
import { useMyOrdersPage } from '@app/composables/use-my-orders-page';
import { useReorder } from '@app/composables/use-reorder';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './orders.i18n';

const PAGE_SIZE = 8;

const SORTS = ['-createdAt', 'createdAt'] as const;

type Sort = (typeof SORTS)[number];

/**
 * The shopper's orders, newest first, as the boards draw them: one row
 * per order with its products, number, status, date, item count and
 * total, and "Buy again" for an order that arrived. The carrier's name
 * follows the item count; an order handled outside any carrier has none.
 *
 * Page and sort live in the query string, so a row's "Details" and the
 * browser's Back return to the same page.
 */
@Component({
  selector: 'app-storefront-account-orders',
  imports: [
    AccountLoadError,
    AccountPageHeader,
    OrderStatusBadge,
    OrderThumbs,
    ShopTime,
    UiAttrs,
    UiButton,
    UiPagination,
    UiSelect,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './orders.html',
})
export class StorefrontAccountOrders {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly PAGE_SIZE = PAGE_SIZE;

  protected readonly state = asyncSetup(async () => {
    const { t, n, locale } = useStoreI18n('components/Storefront/Account/Orders', MESSAGES);
    useHead({ title: () => t('title') });
    const route = useRoute();
    const router = useRouter();
    const localePath = useLocalePath();
    const { reorder, reordering } = useReorder();
    // Buying an order again needs a cart: a browse-only store has none.
    const cartEnabled = useStoreFeature('cart');
    const ordering = computed<Sort>(() =>
      SORTS.includes(route.query.ordering as Sort) ? (route.query.ordering as Sort) : '-createdAt',
    );
    const { orders, status, refresh, page } = await useMyOrdersPage({ pageSize: PAGE_SIZE, ordering });
    const sortItems = computed(() => [
      { label: t('sort.newest'), value: '-createdAt' },
      { label: t('sort.oldest'), value: 'createdAt' },
    ]);
    function sortBy(value: Sort) {
      router.replace({
        query: { ...route.query, ordering: value === '-createdAt' ? undefined : value, page: undefined },
      });
    }
    const canBuyAgain = (order: Order) => order.status === 'DELIVERED' || order.status === 'COMPLETED';
    const itemCount = (order: Order) => order.items.reduce((sum, item) => sum + (item.quantity ?? 0), 0);
    const detailsTo = (order: Order) => localePath({ name: 'account-orders-id', params: { id: order.id } });
    const pageLink = (target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } });
    return {
      t,
      n,
      locale,
      route,
      localePath,
      reorder,
      reordering,
      cartEnabled,
      ordering,
      orders,
      status,
      refresh,
      page,
      sortItems,
      sortBy,
      canBuyAgain,
      itemCount,
      detailsTo,
      pageLink,
    };
  });
}
