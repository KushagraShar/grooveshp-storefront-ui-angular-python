import { computed, signal } from '@angular/core';
import { useAsyncData } from '@core/async-data';
import { useToast } from '@ui/toast/use-toast';
import type { AllAuthProvider, AllAuthProviderAccount } from '@shared/openapi-allauth/types.gen';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAccount from './use-all-auth-account';
import useAllAuthAuthentication from './use-all-auth-authentication';
import type { ToastInput } from './use-recovery-codes';
import { useSocialProviders } from './use-social-providers';

/** A social account that is linked, or a provider the shopper can still connect. */
export type ProviderCard =
  | { kind: 'linked'; key: string; providerId: string; name: string; account: AllAuthProviderAccount }
  | { kind: 'connect'; key: string; providerId: string; name: string; provider: AllAuthProvider };

/**
 * The social accounts linked to the shopper's, and the providers the store
 * offers that are not linked yet. A provider the store has since stopped
 * offering keeps its linked accounts, so the shopper can still unlink them.
 * Connecting runs the storefront's own OAuth route with `process=connect`
 * and the provider callback page brings the shopper back. Every provider
 * the store offers can be linked: it signs in through the same token flow
 * (`usableSocialProviders`).
 *
 * Disconnecting answers with the shopper's remaining accounts (allauth's
 * `ManageProvidersView.delete`, `headless/socialaccount/views.py`), which
 * replace the list. One change at a time: `busy` names the account or
 * provider in flight. Await it in the component's `asyncSetup`.
 */
export async function useProviderAccounts(options: { disconnected: (account: AllAuthProviderAccount) => ToastInput }) {
  const { connectedThirdPartyProviderAccounts, disconnectThirdPartyProviderAccount } = useAllAuthAccount();
  const { providerRedirect } = useAllAuthAuthentication();
  const { providers } = useSocialProviders();
  const toast = useToast();

  const { data: linked } = await useAsyncData('providerAccounts', () => connectedThirdPartyProviderAccounts());

  const accounts = computed(() => linked()?.data ?? []);

  const cards = computed<ProviderCard[]>(() => {
    const linkedCard = (account: AllAuthProviderAccount): ProviderCard => ({
      kind: 'linked',
      key: `${account.provider.id}:${account.uid}`,
      providerId: account.provider.id,
      name: account.provider.name,
      account,
    });
    const offered = providers().flatMap((provider): ProviderCard[] => {
      const own = accounts().filter((account) => account.provider.id === provider.id);
      if (own.length) return own.map(linkedCard);
      return [{ kind: 'connect', key: provider.id, providerId: provider.id, name: provider.name, provider }];
    });
    const offeredIds = new Set(providers().map((provider) => provider.id));
    const withdrawn = accounts()
      .filter((account) => !offeredIds.has(account.provider.id))
      .map(linkedCard);
    return [...offered, ...withdrawn];
  });

  const busy = signal<string | null>(null);

  async function disconnect(account: AllAuthProviderAccount) {
    busy.set(`${account.provider.id}:${account.uid}`);
    try {
      linked.set(
        await disconnectThirdPartyProviderAccount({
          provider: account.provider.id,
          account: account.uid,
        }),
      );
      toast.add(options.disconnected(account));
    } catch (error) {
      handleAllAuthClientError(error);
    } finally {
      busy.set(null);
    }
  }

  function connect(provider: AllAuthProvider) {
    busy.set(provider.id);
    providerRedirect(provider, 'connect');
  }

  return { accounts, cards, busy, disconnect, connect };
}
