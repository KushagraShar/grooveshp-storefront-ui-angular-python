import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useUserSession } from '@core/session';
import { TranslatedText } from '@core/translated-text';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiBadge } from '@ui/badge/badge';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { UiSeparator } from '@ui/separator/separator';
import type { AccountSummary } from '@shared/types/account-summary';
import { ShopTime } from '@app/components/shop-time';
import { StorefrontAccountPage } from '@app/components/storefront/account-page';
import { useAccountNavigation, useOnAccountOverview } from '@app/composables/use-account-navigation';
import type { AccountNavKey } from '@app/composables/use-account-navigation';
import { useLazyApi } from '@app/composables/use-api';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useSignOut } from '@app/composables/use-sign-out';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './account-shell.i18n';

const CHIP = 'bg-(--ui-text-inverted)/10 text-inverted ring-0';

/**
 * The signed-in account area's frame, as the boards draw it: an ink band
 * with the shopper's name, standing and figures across the top, and the
 * account's pages in a sidebar beside the page from `lg` up.
 *
 * On a phone the band shows on the overview alone — whose tiles are the
 * navigation there — and every other account page opens with a way back
 * to it instead.
 *
 * The figures come from one BFF request (`/api/user/account/summary`),
 * lazy so a client navigation into the account never waits on it. Each
 * shows only while the navigation offers its page: the same gates, so
 * the band never quotes points for a programme the store switched off.
 */
@Component({
  selector: 'app-chrome-account-shell',
  imports: [
    NgTemplateOutlet,
    ShopTime,
    StorefrontAccountPage,
    TranslatedText,
    UiAttrs,
    UiAvatar,
    UiBadge,
    UiContainer,
    UiIcon,
    UiLink,
    UiSeparator,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './account-shell.html',
})
export class ChromeAccountShell {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly String = String;
  protected readonly CHIP = CHIP;

  protected readonly i18n = useStoreI18n('components/Chrome/AccountShell', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly img = useMediaStreamImage();
  protected readonly userSession = useUserSession();
  protected readonly accountNavigation = useAccountNavigation();
  protected readonly onOverview = useOnAccountOverview();
  protected readonly signOut = useSignOut();

  private readonly lazyApi = useLazyApi<AccountSummary>('/api/user/account/summary', {
    key: 'account-summary',
    method: 'GET',
  });

  private readonly offers = (key: AccountNavKey) => this.accountNavigation.items().some((item) => item.key === key);

  /** The shopper's name, else their username, else their email. */
  protected readonly name = computed(() => {
    const full = [this.userSession.user()?.firstName, this.userSession.user()?.lastName].filter(Boolean).join(' ');
    return full || this.userSession.user()?.username || this.userSession.user()?.email || '';
  });

  protected readonly avatarSrc = computed(() => {
    const path = this.userSession.user()?.mainImagePath;
    if (!path) return undefined;
    return this.img(path, { width: 144, height: 144, fit: 'cover' }, { provider: 'mediaStream' });
  });

  protected readonly tierName = computed(() => {
    const tier = this.lazyApi.data()?.loyalty?.tier;
    return tier && this.offers('rewards') ? extractTranslated(tier, 'name', this.i18n.locale()) : null;
  });

  protected readonly isBusiness = computed(
    () => this.offers('business') && this.lazyApi.data()?.businessStatus === 'APPROVED',
  );

  protected readonly stats = computed(() => {
    const value = this.lazyApi.data();
    if (!value) return [];
    return [
      ...(value.loyalty && this.offers('rewards')
        ? [{ key: 'points', figure: this.i18n.n(value.loyalty.pointsBalance), label: this.i18n.t('stats.points') }]
        : []),
      { key: 'orders', figure: this.i18n.n(value.ordersCount), label: this.i18n.t('stats.orders') },
      ...(value.giftCardBalance !== null && this.offers('gift_cards')
        ? [
            {
              key: 'gift',
              figure: this.i18n.n(value.giftCardBalance, 'currency'),
              label: this.i18n.t('stats.gift_balance'),
            },
          ]
        : []),
    ];
  });
}
