import { Component, computed, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiIcon } from '@ui/icon/icon';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '@ui/navigation-menu/navigation-menu';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { withCurrentPage } from '@app/utils/menu-dropdown';
import { isSecurityPage } from '@app/utils/route';
import { MESSAGES } from './auth-settings-navigation.i18n';

@Component({
  selector: 'app-webside-account-auth-settings-navigation',
  imports: [UiButton, UiCard, UiDrawer, UiIcon, UiNavigationMenu, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './auth-settings-navigation.html',
})
export class WebsideAccountAuthSettingsNavigation {
  private readonly localePath = useLocalePath();
  private readonly route = useRoute();
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/AuthSettingsNavigation', MESSAGES);
  protected readonly device = useDevice();
  private readonly nuxtApp = useApp();
  protected readonly isDrawerOpen = signal(false);

  private readonly routeName = computed(() => {
    const name = this.nuxtApp.$routeBaseName(this.route);
    return typeof name === 'string' ? name : '';
  });

  // Security stays the active entry on every page under it (email, password,
  // devices, connected accounts, every two-step page), marked as the
  // shopper's location there and as the page only on its own (`currentMark`).
  protected readonly items = computed<NavigationMenuItem[]>(() =>
    withCurrentPage(
      [
        {
          label: this.i18n.t('navigation.profile'),
          icon: 'i-heroicons-user',
          to: this.localePath('account-settings'),
          active: this.routeName() === 'account-settings',
        },
        {
          label: this.i18n.t('navigation.security'),
          icon: 'i-heroicons-shield-check',
          to: this.localePath('account-security'),
          active: isSecurityPage(this.routeName()),
        },
        {
          label: this.i18n.t('navigation.privacy'),
          icon: 'i-heroicons-lock-closed',
          to: this.localePath('account-settings-privacy'),
          active: this.routeName() === 'account-settings-privacy',
        },
      ],
      this.route.path,
    ),
  );

  protected readonly activeItem = computed(() => this.items().find((item) => item.active) ?? null);

  constructor() {
    watch(
      () => this.route.path,
      () => {
        if (this.device.isMobileOrTablet() && this.isDrawerOpen()) {
          this.isDrawerOpen.set(false);
        }
      },
    );
  }
}
