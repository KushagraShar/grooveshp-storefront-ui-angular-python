import { signal } from '@angular/core';
import { clearNuxtData, useAsyncData } from '@core/async-data';
import { useLocalePath } from '@core/i18n';
import { watchEffect } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useToast } from '@ui/toast/use-toast';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAccount from './use-all-auth-account';
import type { ToastInput } from './use-recovery-codes';

/**
 * Turning the authenticator app off, apart from its drawing
 * (`Storefront/Account/TwoFactorTotpDeactivate` and the tenants' own): the
 * page is only for a shopper who has one, so while allauth cannot report
 * it (the same `authenticators/totp/svg` request the activation reads) the
 * shopper goes back to the Security page. `deactivate()` resolves `true` once
 * the app is unlinked, after toasting `messages.deactivated()` (the
 * drawing's own words and icon), `onDeactivated` and the way back to
 * the Security page. A refusal is allauth's, through `handleAllAuthClientError`.
 *
 * Await it in the component's `asyncSetup`: the status is read before it
 * returns. Its
 * hooks are registered before that wait, while the component is still
 * the current instance.
 */
export async function useTotpDeactivation(options: {
  messages: { deactivated: () => ToastInput };
  onDeactivated: () => void;
}) {
  const { deactivateTotp, totpAuthenticatorStatus } = useAllAuthAccount();
  const toast = useToast();
  const localePath = useLocalePath();

  const loading = signal(false);

  const request = useAsyncData('totpAuthenticatorStatus', () => totpAuthenticatorStatus());

  watchEffect(async () => {
    if (request.error()) {
      await navigateTo(localePath('account-security'));
    }
  });

  async function deactivate(): Promise<boolean> {
    try {
      loading.set(true);
      await deactivateTotp();
      // The activation page reads the same key: the status it holds is gone.
      clearNuxtData('totpAuthenticatorStatus');
      toast.add(options.messages.deactivated());
      options.onDeactivated();
      await navigateTo(localePath('account-security'));
      return true;
    } catch (failure) {
      handleAllAuthClientError(failure);
      return false;
    } finally {
      loading.set(false);
    }
  }

  await request;

  return { loading, deactivate };
}
