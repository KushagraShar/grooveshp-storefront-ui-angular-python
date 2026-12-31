import { Component, computed, input } from '@angular/core';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import type { BadgeOptions } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiTable } from '@ui/table/table';
import type { TableColumn } from '@ui/table/table';
import { AccountProviderIcon } from '@app/components/account/provider/icon';
import { WebsideAccountAreaSection } from '@app/components/variants/webside/account-area/section';
import { useProviderAccounts } from '@app/composables/use-provider-accounts';
import type { ProviderCard } from '@app/composables/use-provider-accounts';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './providers-manage.i18n';

@Component({
  selector: 'app-webside-account-providers-manage',
  imports: [AccountProviderIcon, UiBadge, UiButton, UiSlot, UiTable, WebsideAccountAreaSection],
  host: { 'data-host': '' },
  templateUrl: './providers-manage.html',
})
export class WebsideAccountProvidersManage {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly mounted = useMounted();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Account/ProvidersManage', MESSAGES);
    const { cards, busy, disconnect, connect } = await useProviderAccounts({
      disconnected: (account) => ({ title: t('success.title', { provider: account.provider.name }), color: 'success' }),
    });
    const loading = computed(() => busy() !== null);
    function getProviderColor(providerName: string) {
      const colors: Record<string, Partial<BadgeOptions['color']>> = {
        google: 'error',
        facebook: 'info',
        twitter: 'info',
        microsoft: 'info',
        apple: 'neutral',
        gitlab: 'warning',
        linkedin: 'info',
      };
      return colors[providerName.toLowerCase()] || 'primary';
    }
    const columns: TableColumn<ProviderCard>[] = [
      {
        accessorKey: 'name',
        header: t('provider'),
      },
      {
        id: 'account',
        header: t('account'),
      },
      {
        id: 'actions',
      },
    ];
    return { t, cards, busy, loading, getProviderColor, columns, disconnect, connect };
  });
}
