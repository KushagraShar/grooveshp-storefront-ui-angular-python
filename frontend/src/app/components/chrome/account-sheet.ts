import { Component, computed, model } from '@angular/core';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiSlot } from '@ui/core/slot';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { useAccountQuickMenu } from '@app/composables/use-account-quick-menu';
import { useSignOut } from '@app/composables/use-sign-out';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './account-sheet.i18n';

const AVATAR_UI = { root: 'bg-volt', fallback: 'font-extrabold text-on-volt' };

const UI = {
  content: 'rounded-t-[1.5rem]',
  header: 'flex flex-col gap-1 px-5 pt-4 pb-3',
  body: 'px-3 pb-6',
};

/**
 * The phone's account sheet, opened from the tab bar's Account tab: who
 * the shopper is, their standing (tier and points, business account) and
 * the pages worth one tap — the account, orders, notifications (with
 * their unread count), favourites, rewards and security — and signing out.
 */
@Component({
  selector: 'app-chrome-account-sheet',
  imports: [LinkTo, UiAvatar, UiDrawer, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './account-sheet.html',
})
export class ChromeAccountSheet {
  readonly open = model<boolean>(false);

  protected readonly AVATAR_UI = AVATAR_UI;
  protected readonly UI = UI;

  protected readonly i18n = useStoreI18n('components/Chrome/AccountSheet', MESSAGES);
  protected readonly signOut = useSignOut();
  protected readonly menu = useAccountQuickMenu([
    'overview',
    'orders',
    'notifications',
    'favourites',
    'rewards',
    'security',
  ]);

  // The sheet's description is always something: a dialog without one is
  // an accessibility error, and an account may have neither standing nor email.
  protected readonly standing = computed(
    () =>
      [
        this.menu.pointsBalance() !== null
          ? [
              this.menu.tierName(),
              this.i18n.t('points', { count: this.i18n.n(this.menu.pointsBalance()!) }, this.menu.pointsBalance()!),
            ]
              .filter(Boolean)
              .join(' · ')
          : '',
        this.menu.isBusiness() ? this.i18n.t('business') : '',
      ]
        .filter(Boolean)
        .join(' · ') ||
      this.menu.email() ||
      this.i18n.t('menu'),
  );

  // Any navigation closes the sheet, whichever row started it.
  private readonly route = useRoute();

  constructor() {
    watch(
      this.open,
      (isOpen) => {
        if (isOpen) this.menu.load();
      },
      { immediate: true },
    );
    watch(
      () => this.route.fullPath,
      () => {
        this.open.set(false);
      },
    );
  }
}
