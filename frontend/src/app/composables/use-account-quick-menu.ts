import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useUserSession } from '@core/session';
import type { AccountSummary } from '@shared/types/account-summary';
import { extractTranslated } from '@app/utils/translate';
import { useAccountNavigation } from './use-account-navigation';
import type { AccountNavKey } from './use-account-navigation';
import { useLazyApi } from './use-api';
import { useMediaStreamImage } from './use-media-stream-image';

/**
 * What the two quick account menus show — the header's dropdown on
 * desktop and the bottom sheet on a phone: who the shopper is, their
 * standing (tier and points, business account) and the few account pages
 * worth one tap.
 *
 * The pages are the account navigation's own entries (`useAccountNavigation`),
 * so a page the store has switched off is never offered. The standing
 * comes from the account summary, asked for each time a menu opens —
 * these menus live in the header of every page, and most visits never
 * open one — and shown only where the navigation offers the programme
 * (a store without rewards never has its points quoted).
 */
export function useAccountQuickMenu(keys: AccountNavKey[]) {
  const { $i18n } = useApp();
  const { user } = useUserSession();
  const img = useMediaStreamImage();
  const { items } = useAccountNavigation();

  const { data: summary, execute } = useLazyApi<AccountSummary>('/api/user/account/summary', {
    key: 'account-quick-menu-summary',
    method: 'GET',
    immediate: false,
    server: false,
  });

  const offers = (key: AccountNavKey) => items().some((item) => item.key === key);

  /** The shopper's name, else their email. */
  const name = computed(() => {
    const full = [user()?.firstName, user()?.lastName].filter(Boolean).join(' ');
    return full || user()?.email || '';
  });

  const avatarSrc = computed(() => {
    const path = user()?.mainImagePath;
    if (!path) return undefined;
    return img(path, { width: 96, height: 96, fit: 'cover' }, { provider: 'mediaStream' });
  });

  const pages = computed(() =>
    keys.map((key) => items().find((item) => item.key === key)).filter((item) => item !== undefined),
  );

  const loyalty = computed(() => (offers('rewards') ? (summary()?.loyalty ?? null) : null));

  const tierName = computed(() =>
    loyalty()?.tier ? (extractTranslated(loyalty()!.tier!, 'name', $i18n.locale()) ?? null) : null,
  );

  const isBusiness = computed(() => offers('business') && summary()?.businessStatus === 'APPROVED');

  /**
   * Asks for the summary, every time a menu opens: points and the tier
   * change as the shopper buys, and a failed request deserves another
   * try. What was fetched before stays on screen until the answer lands;
   * signing out drops it (`clearNuxtData` in the auth plugin), so the next
   * shopper never sees it.
   */
  function load() {
    execute();
  }

  return {
    name,
    email: computed(() => user()?.email ?? ''),
    avatarSrc,
    pages,
    pointsBalance: computed(() => loyalty()?.pointsBalance ?? null),
    tierName,
    isBusiness,
    load,
  };
}
