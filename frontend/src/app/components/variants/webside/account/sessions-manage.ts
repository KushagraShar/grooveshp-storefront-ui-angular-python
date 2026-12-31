import { Component, computed, input, output } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import type { DropdownMenuItem } from '@ui/dropdown-menu/dropdown-menu';
import { UiEmpty } from '@ui/empty/empty';
import { UiIcon } from '@ui/icon/icon';
import type { TableColumn } from '@ui/table/table';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { AllAuthSession } from '@shared/openapi-allauth/types.gen';
import { deviceClassFromUserAgent } from '@shared/utils/device-class';
import type { DeviceClass } from '@shared/utils/device-class';
import { browserOf, operatingSystemOf } from '@shared/utils/user-agent';
import { ShopTime } from '@app/components/shop-time';
import { WebsideAccountAreaSection } from '@app/components/variants/webside/account-area/section';
import { WebsideAccountAreaTable } from '@app/components/variants/webside/account-area/table';
import { useSessionsManage } from '@app/composables/use-sessions-manage';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useText } from '@app/composables/use-text';
import { MESSAGES } from './sessions-manage.i18n';

// One icon per device class, from the same UA rules the SSR render uses.
const DEVICE_ICON: Readonly<Record<DeviceClass, string>> = {
  mobile: 'i-heroicons-device-phone-mobile',
  tablet: 'i-heroicons-device-tablet',
  desktop: 'i-heroicons-computer-desktop',
};

@Component({
  selector: 'app-webside-account-sessions-manage',
  imports: [
    ShopTime,
    TranslatedText,
    UiAlert,
    UiBadge,
    UiButton,
    UiDropdownMenu,
    UiEmpty,
    UiIcon,
    UiSlot,
    UiTooltip,
    WebsideAccountAreaSection,
    WebsideAccountAreaTable,
  ],
  host: { 'data-host': '' },
  templateUrl: './sessions-manage.html',
})
export class WebsideAccountSessionsManage {
  readonly deleteSession = output<void>();

  readonly rootAttrs = input<RootAttrs>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/SessionsManage', MESSAGES);
  protected readonly text = useText();

  protected readonly sessionsManage = useSessionsManage({
    // Worded for what was ended: one session, or every other one.
    signedOut: (count) => ({ title: this.i18n.t('session.logged_out', count), color: 'success' }),
  });

  protected readonly loading = computed(() => this.sessionsManage.busy() !== null);

  protected readonly logout = async (fromSessions: AllAuthSession[], key: number | 'others') => {
    if (await this.sessionsManage.signOut(fromSessions, key)) {
      this.deleteSession.emit();
    }
  };

  protected readonly deviceIcon = (userAgent: string) => DEVICE_ICON[deviceClassFromUserAgent(userAgent)];
  protected readonly browserName = (userAgent: string) => browserOf(userAgent) ?? this.i18n.t('unknown');
  protected readonly systemName = (userAgent: string) => operatingSystemOf(userAgent) ?? this.i18n.t('unknown');

  protected readonly columns: TableColumn<AllAuthSession>[] = [
    {
      accessorKey: 'is_current',
    },
    {
      accessorKey: 'device',
      header: this.i18n.t('device'),
    },
    {
      accessorKey: 'ip',
      header: this.i18n.t('ip_address'),
    },
    {
      accessorKey: 'created_at',
      header: this.i18n.t('activity'),
    },
    {
      id: 'actions',
    },
  ];

  protected readonly data = computed(() => {
    return (
      this.sessionsManage.sessions()?.map((session) => ({
        is_current: session.is_current,
        ip: session.ip,
        user_agent: session.user_agent,
        created_at: session.created_at,
        last_seen_at: session.last_seen_at,
        id: session.id,
      })) || []
    );
  });

  protected readonly getActionItems = (session: AllAuthSession): DropdownMenuItem[][] => {
    return [
      [
        {
          label: this.i18n.t('logout'),
          icon: 'i-heroicons-arrow-right-start-on-rectangle',
          class: session.is_current ? '' : 'cursor-pointer',
          ui: {
            itemLeadingIcon: 'text-red-500 dark:text-red-500 hover:text-red-500 hover:dark:text-red-500',
          },
          disabled: session.is_current,
          onSelect: () => {
            if (!session.is_current) {
              this.logout([session], session.id);
            }
          },
        },
      ],
    ];
  };
}
