import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTabs } from '@ui/tabs/tabs';
import type { TabsItem, TabValue } from '@ui/tabs/tabs';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountNotificationsItem } from '@app/components/account/notifications/item';
import { AccountNotificationsPushSettings } from '@app/components/account/notifications/push-settings';
import { AccountPageHeader } from '@app/components/account/page-header';
import { EmptyState } from '@app/components/empty/state';
import { Ordering } from '@app/components/ordering';
import { PaginationPageNumber } from '@app/components/pagination/page-number';
import { useAccountNotifications } from '@app/composables/use-account-notifications';
import type { NotificationSeenFilter } from '@app/composables/use-account-notifications';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './notifications.i18n';

@Component({
  selector: 'app-storefront-account-notifications',
  imports: [
    AccountLoadError,
    AccountNotificationsItem,
    AccountNotificationsPushSettings,
    AccountPageHeader,
    EmptyState,
    Ordering,
    PaginationPageNumber,
    UiAttrs,
    UiButton,
    UiIcon,
    UiSkeleton,
    UiSlot,
    UiTabs,
  ],
  host: { 'data-host': '' },
  templateUrl: './notifications.html',
})
export class StorefrontAccountNotifications {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/Account/Notifications', MESSAGES);
    const localePath = useLocalePath();
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const {
      unseenCount,
      filter,
      ordering,
      pageSize,
      status,
      error,
      refresh,
      orderingOptions,
      pagination,
      rows,
      hasUnseenInView,
      onFilterChange,
      onRowClick,
      onToggleSeen,
      isMarkingAllSeen,
      onMarkAllSeen,
    } = await useAccountNotifications({
      toasts: {
        allSeen: () => ({ title: t('mark_all.success_title'), color: 'success', icon: 'i-lucide-circle-check' }),
      },
      titles: {
        toggle: () => t('error.toggle_title'),
        markAll: () => t('mark_all.error_title'),
      },
    });
    const filterItems = computed((): (TabsItem & { value: NotificationSeenFilter })[] => [
      { label: t('filters.all'), value: 'all' },
      {
        label: t('filters.unseen'),
        value: 'unseen',
        ...(unseenCount() > 0 ? { badge: unseenCount() } : {}),
      },
      { label: t('filters.seen'), value: 'seen' },
    ]);
    const onFilterChosen = (value: TabValue) => {
      const chosen = filterItems().find((item) => item.value === value);
      if (chosen) void onFilterChange(chosen.value);
    };
    return {
      t,
      localePath,
      filter,
      ordering,
      pageSize,
      status,
      error,
      refresh,
      orderingOptions,
      pagination,
      rows,
      hasUnseenInView,
      onFilterChosen,
      onRowClick,
      onToggleSeen,
      isMarkingAllSeen,
      onMarkAllSeen,
      filterItems,
    };
  });
}
