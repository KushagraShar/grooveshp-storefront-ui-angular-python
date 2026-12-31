import { Component, computed } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import { useUserSession } from '@core/session';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { ChromeMobileMenuLoyalty } from './mobile-menu-loyalty';

/**
 * The signed-in shopper at the top of the phone menu: their initials,
 * their name, and — on a store that runs the loyalty programme — their
 * tier and points; their email otherwise. The whole card links to the
 * account.
 *
 * Mounted only once the menu is first opened (see `ChromeMobileMenu`,
 * which premounts the rest of the panel), which is when the loyalty
 * summary is worth asking for.
 */
@Component({
  selector: 'app-chrome-mobile-menu-account',
  imports: [ChromeMobileMenuLoyalty, UiAvatar, UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './mobile-menu-account.html',
})
export class ChromeMobileMenuAccount {
  protected readonly i18n = useI18n();
  protected readonly localePath = useLocalePath();
  protected readonly userSession = useUserSession();
  protected readonly loyaltyEnabled = useStoreFeature('loyalty');

  protected readonly name = computed(() =>
    [this.userSession.user()?.firstName, this.userSession.user()?.lastName].filter(Boolean).join(' '),
  );
}
