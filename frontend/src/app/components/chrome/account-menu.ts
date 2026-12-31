import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import { useAccountQuickMenu } from '@app/composables/use-account-quick-menu';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useSignOut } from '@app/composables/use-sign-out';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './account-menu.i18n';

const AVATAR_UI = { root: 'bg-volt', fallback: 'text-[0.8125rem] font-extrabold text-on-volt' };

const MENU_AVATAR_UI = { root: 'bg-volt', fallback: 'font-extrabold text-on-volt' };

const MENU_UI = { content: 'w-72' };

/**
 * The header's account control: the "Sign in" button, or the signed-in
 * shopper's avatar opening their menu — their name and email, their
 * standing (tier and points, business account) and the pages worth one
 * tap: the account, orders, favourites, rewards and security.
 *
 * Drawn in the browser alone. Which of the two it is depends on the visitor,
 * and this header is part of the cached anonymous render. The SSR
 * fallback is the sign-in button — what an anonymous visitor, the
 * common case on a cached page, ends up seeing — so nothing shifts for
 * them when the real control hydrates.
 */
@Component({
  selector: 'app-chrome-account-menu',
  imports: [UiAvatar, UiBadge, UiButton, UiDropdownMenu, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './account-menu.html',
})
export class ChromeAccountMenu {
  protected readonly mounted = useMounted();

  protected readonly AVATAR_UI = AVATAR_UI;
  protected readonly MENU_AVATAR_UI = MENU_AVATAR_UI;
  protected readonly MENU_UI = MENU_UI;

  protected readonly i18n = useStoreI18n('components/Chrome/AccountMenu', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly userSession = useUserSession();
  protected readonly authLinks = useAuthLinks();
  private readonly signOut = useSignOut();
  protected readonly menu = useAccountQuickMenu(['overview', 'orders', 'favourites', 'rewards', 'security']);

  protected readonly items = computed(() => [
    [
      {
        label: this.menu.name(),
        slot: 'account' as const,
        // A label, not a disabled row: the shopper's card is not an action.
        type: 'label' as const,
      },
    ],
    this.menu.pages().map((page) => ({
      label: page.key === 'overview' ? this.i18n.t('account') : page.label,
      icon: page.icon,
      to: page.to,
    })),
    [
      {
        label: this.i18n.t('sign_out'),
        icon: 'i-lucide-log-out',
        onSelect: () => this.signOut.signOut(),
      },
    ],
  ]);

  protected onOpenChange(isOpen: boolean) {
    if (isOpen) this.menu.load();
  }
}
