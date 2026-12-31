import { Component, input } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { TranslatedText } from '@core/translated-text';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { AllAuthSession } from '@shared/openapi-allauth/types.gen';
import { deviceClassFromUserAgent } from '@shared/utils/device-class';
import type { DeviceClass } from '@shared/utils/device-class';
import { browserOf, operatingSystemOf } from '@shared/utils/user-agent';
import { ShopTime } from '@app/components/shop-time';
import { useSessionsManage } from '@app/composables/use-sessions-manage';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { AccountSection } from './section';
import { MESSAGES } from './sessions-manage.i18n';

const DEVICE_ICON: Readonly<Record<DeviceClass, string>> = {
  mobile: 'i-lucide-smartphone',
  tablet: 'i-lucide-tablet',
  desktop: 'i-lucide-monitor',
};

/**
 * Where the shopper is signed in, as the boards draw it: a section with
 * "Sign out everywhere else", one row per session — the browser and
 * system it runs in, this device marked, when it was last active — and
 * signing out of any other one.
 *
 * "Last active" needs allauth's activity tracking; without it the row
 * says when the session signed in. No location: allauth records none
 * (PLAN B44). The sessions are the auth store's, refreshed on mount.
 */
@Component({
  selector: 'app-account-sessions-manage',
  imports: [AccountSection, ShopTime, TranslatedText, UiBadge, UiButton, UiIcon, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './sessions-manage.html',
})
export class AccountSessionsManage {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Account/SessionsManage', MESSAGES);

  protected readonly sessionsManage = useSessionsManage({
    signedOut: (count) => ({ title: this.i18n.t('signed_out', count), color: 'success' }),
  });

  protected readonly describe = (session: AllAuthSession) => ({
    icon: DEVICE_ICON[deviceClassFromUserAgent(session.user_agent)],
    name: this.deviceName(session.user_agent),
    seen: new Date((session.last_seen_at ?? session.created_at) * 1000).toISOString(),
    tracked: session.last_seen_at !== undefined,
  });

  /** "Chrome on Windows"; just the one that is known; or "Unknown device". */
  private deviceName(userAgent: string) {
    const browser = browserOf(userAgent);
    const system = operatingSystemOf(userAgent);
    if (browser && system) return this.i18n.t('device', { browser, system });
    return browser ?? system ?? this.i18n.t('unknown_device');
  }
}
