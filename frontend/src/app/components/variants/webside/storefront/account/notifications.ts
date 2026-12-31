import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTabs } from '@ui/tabs/tabs';
import type { TabValue } from '@ui/tabs/tabs';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { AccountNotificationsPushSettings } from '@app/components/account/notifications/push-settings';
import { ShopTime } from '@app/components/shop-time';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAreaPaginationPageNumber } from '@app/components/variants/webside/account-area/pagination/page-number';
import { WebsideEmptyState } from '@app/components/variants/webside/empty/state';
import { WebsideError } from '@app/components/variants/webside/error';
import { WebsideOrdering } from '@app/components/variants/webside/ordering';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useAccountNotifications } from '@app/composables/use-account-notifications';
import type { NotificationSeenFilter } from '@app/composables/use-account-notifications';
import { useNotificationPresentation } from '@app/composables/use-notification-presentation';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './notifications.i18n';

@Component({
  selector: 'app-webside-storefront-account-notifications',
  imports: [
    AccountNotificationsPushSettings,
    ShopTime,
    UiBadge,
    UiButton,
    UiCard,
    UiIcon,
    UiSkeleton,
    UiSlot,
    UiTabs,
    UiTooltip,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAreaPaginationPageNumber,
    WebsideEmptyState,
    WebsideError,
    WebsideOrdering,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './notifications.html',
})
export class WebsideStorefrontAccountNotifications {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly countTo = countTo;
  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/variants/webside/Storefront/Account/Notifications', MESSAGES);
    const localePath = useLocalePath();
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const { presentationFor } = useNotificationPresentation();
    const {
      filter,
      ordering,
      pageSize,
      status,
      error,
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
        allSeen: () => ({ title: t('mark_all.success_title'), color: 'success', icon: 'i-heroicons-check-circle' }),
      },
      titles: {
        toggle: () => t('error.toggle_title'),
        markAll: () => t('mark_all.error_title'),
      },
    });
    const filterItems = computed<{ label: string; value: NotificationSeenFilter }[]>(() => [
      { label: t('filters.all'), value: 'all' },
      { label: t('filters.unseen'), value: 'unseen' },
      { label: t('filters.seen'), value: 'seen' },
    ]);
    const onTabChange = (value: TabValue) => {
      const tab = filterItems().find((item) => item.value === value);
      if (tab) void onFilterChange(tab.value);
    };
    return {
      t,
      locale,
      localePath,
      presentationFor,
      filter,
      ordering,
      pageSize,
      status,
      error,
      orderingOptions,
      pagination,
      rows,
      hasUnseenInView,
      onTabChange,
      onRowClick,
      onToggleSeen,
      isMarkingAllSeen,
      onMarkAllSeen,
      filterItems,
    };
  });
}
