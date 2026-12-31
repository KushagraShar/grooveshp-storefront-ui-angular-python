import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { useUserSession } from '@core/session';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { DesktopOnly } from '@app/components/desktop-only';
import { MobileOrTabletOnly } from '@app/components/mobile-or-tablet-only';
import { WebsideAccountAreaLoyaltyProgressHero } from '@app/components/variants/webside/account-area/loyalty/progress-hero';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideLogoutButton } from '@app/components/variants/webside/logout/button';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useAccountMenus } from '@app/composables/use-account-menus';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './overview.i18n';

@Component({
  selector: 'app-webside-storefront-account-overview',
  imports: [
    DesktopOnly,
    LinkTo,
    MobileOrTabletOnly,
    UiAvatar,
    UiCard,
    UiIcon,
    UiSlot,
    WebsideAccountAreaLoyaltyProgressHero,
    WebsideAccountAreaPageWrapper,
    WebsideLogoutButton,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './overview.html',
})
export class WebsideStorefrontAccountOverview {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly accountMenus = useAccountMenus();
  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Account/Overview', MESSAGES);
  protected readonly userSession = useUserSession();
  protected readonly localePath = useLocalePath();
  protected readonly loyaltyEnabled = useStoreFeature('loyalty');

  protected readonly quickStats = computed(() => [
    {
      label: this.i18n.t('account.email'),
      value: this.userSession.user()?.email || '-',
      icon: 'i-heroicons-envelope-open',
      bgClass: 'flex items-center justify-center bg-primary-100 dark:bg-primary-900/20',
      iconClass: 'text-primary-600 dark:text-primary-400',
    },
    {
      label: this.i18n.t('account.username'),
      value: this.userSession.user()?.username || this.userSession.user()?.email?.split('@')[0] || '-',
      icon: 'i-heroicons-user',
      bgClass: 'flex items-center justify-center bg-secondary-100 dark:bg-secondary-900/20',
      iconClass: 'text-secondary-600 dark:text-secondary-400',
    },
    {
      label: this.i18n.t('account.full_name'),
      value:
        this.userSession.user()?.firstName && this.userSession.user()?.lastName
          ? `${this.userSession.user()!.firstName!} ${this.userSession.user()!.lastName!}`
          : this.userSession.user()?.firstName || this.userSession.user()?.lastName || '-',
      icon: 'i-heroicons-user-circle',
      bgClass: 'flex items-center justify-center bg-success-100 dark:bg-success-900/20',
      iconClass: 'text-success-600 dark:text-success-400',
    },
  ]);

  protected readonly menuDescriptions: Record<string, string> = {
    account: this.i18n.t('account.menu_description.account'),
    'account-orders': this.i18n.t('account.menu_description.account-orders'),
    'account-favourites-posts': this.i18n.t('account.menu_description.account-favourites-posts'),
    'account-favourites-products': this.i18n.t('account.menu_description.account-favourites-products'),
    'account-notifications': this.i18n.t('account.menu_description.account-notifications'),
    'account-subscriptions': this.i18n.t('account.menu_description.account-subscriptions'),
    'account-addresses': this.i18n.t('account.menu_description.account-addresses'),
    'account-loyalty': this.i18n.t('account.menu_description.account-loyalty'),
    'account-gift-cards': this.i18n.t('account.menu_description.account-gift-cards'),
    'account-settings': this.i18n.t('account.menu_description.account-settings'),
    'account-security': this.i18n.t('account.menu_description.account-security'),
    'account-reviews': this.i18n.t('account.menu_description.account-reviews'),
  };

  protected readonly activityStats = computed(() => {
    const stats = [];

    if (this.userSession.user()?.phone) {
      stats.push({
        label: this.i18n.t('account.phone'),
        value: this.userSession.user()!.phone!,
        description: this.i18n.t('account.phone_description'),
        icon: 'i-heroicons-phone',
      });
    }

    if (this.userSession.user()?.city || this.userSession.user()?.country) {
      const location = [this.userSession.user()?.city, this.userSession.user()?.country].filter(Boolean).join(', ');
      stats.push({
        label: this.i18n.t('account.location'),
        value: location,
        description: this.i18n.t('account.location_description'),
        icon: 'i-heroicons-map-pin',
      });
    }

    return stats;
  });

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
