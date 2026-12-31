import { Component, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { AccountProviderIcon } from '@app/components/account/provider/icon';
import { useProviderAccounts } from '@app/composables/use-provider-accounts';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './providers-manage.i18n';
import { AccountSection } from './section';

/**
 * The social accounts linked to the shopper's, as the boards draw them: a
 * card per account — the provider, the account it is, "Disconnect" — and
 * one per provider the store offers that is not linked yet, with
 * "Connect". Renders nothing when there is neither.
 *
 * A provider the store has since stopped offering keeps its linked
 * accounts' cards, so the shopper can still unlink them. Connecting runs
 * the storefront's own OAuth route with `process=connect`, and the
 * provider callback page brings the shopper back here. Every provider
 * the store offers can be linked: it signs in through the same token
 * flow (`usableSocialProviders`).
 */
@Component({
  selector: 'app-account-providers-manage',
  imports: [AccountProviderIcon, AccountSection, UiButton],
  host: { 'data-host': '' },
  templateUrl: './providers-manage.html',
})
export class AccountProvidersManage {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Account/ProvidersManage', MESSAGES);
    const { cards, busy, disconnect, connect } = await useProviderAccounts({
      disconnected: (account) => ({ title: t('disconnected', { provider: account.provider.name }), color: 'success' }),
    });
    return { t, cards, busy, disconnect, connect };
  });
}
