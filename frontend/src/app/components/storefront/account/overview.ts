import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { ListMyOrdersResponse, Order } from '@shared/openapi/types.gen';
import { AccountPageHeader } from '@app/components/account/page-header';
import { LoyaltyRewardsCard } from '@app/components/loyalty/rewards-card';
import { OrderProgress } from '@app/components/order/progress';
import { OrderStatusBadge } from '@app/components/order/status-badge';
import { OrderThumbs } from '@app/components/order/thumbs';
import { ShopTime } from '@app/components/shop-time';
import { useAccountNavigation } from '@app/composables/use-account-navigation';
import { useApi } from '@app/composables/use-api';
import { useSignOut } from '@app/composables/use-sign-out';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './overview.i18n';

/**
 * The account overview, as the boards draw it: the latest order and the
 * rewards card side by side, the profile at a glance under them. On a
 * phone the account's pages follow as tiles — the overview is the
 * navigation there (`ChromeAccountShell` hides its sidebar below
 * `lg`) — and the page ends with signing out.
 */
@Component({
  selector: 'app-storefront-account-overview',
  imports: [
    AccountPageHeader,
    LoyaltyRewardsCard,
    OrderProgress,
    OrderStatusBadge,
    OrderThumbs,
    ShopTime,
    UiAttrs,
    UiBadge,
    UiButton,
    UiIcon,
    UiLink,
    UiSkeleton,
  ],
  host: { 'data-host': '' },
  templateUrl: './overview.html',
})
export class StorefrontAccountOverview {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly String = String;

  protected readonly state = asyncSetup(async () => {
    const { t, n, locale } = useStoreI18n('components/Storefront/Account/Overview', MESSAGES);
    useHead({ title: () => t('title') });
    const localePath = useLocalePath();
    const { user } = useUserSession();
    const { items } = useAccountNavigation();
    const { signOut, signingOut } = useSignOut();
    const {
      data: latest,
      status: latestStatus,
      refresh: refreshLatest,
    } = await useApi<ListMyOrdersResponse>('/api/orders/my-orders', {
      key: 'account-latest-order',
      method: 'GET',
      query: { pageSize: 1, ordering: '-createdAt' },
    });
    const latestOrder = computed(() => latest()?.results[0]);
    const offersRewards = computed(() => items().some((item) => item.key === 'rewards'));
    const tiles = computed(() => items().filter((item) => item.key !== 'overview'));
    const greetingName = computed(() => user()?.firstName || user()?.username || user()?.email || '');
    const profile = computed(() => {
      const value = user();
      if (!value) return [];
      return [
        { key: 'email', value: value.email },
        { key: 'phone', value: value.phone },
        { key: 'username', value: value.username },
        { key: 'location', value: [value.city, value.country].filter(Boolean).join(', ') },
      ].filter((row) => row.value);
    });
    const itemCount = (order: Order) => order.items.reduce((sum, item) => sum + (item.quantity ?? 0), 0);
    return {
      t,
      n,
      locale,
      localePath,
      signOut,
      signingOut,
      latestStatus,
      refreshLatest,
      latestOrder,
      offersRewards,
      tiles,
      greetingName,
      profile,
      itemCount,
    };
  });
}
