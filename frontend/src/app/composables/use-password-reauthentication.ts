import { signal } from '@angular/core';
import { useToast } from '@ui/toast/use-toast';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import type { ToastInput } from './use-recovery-codes';

/**
 * Confirming a security change with the account password (allauth's
 * `reauthenticate` step). `submit(password)` sends it and toasts
 * `success`; it resolves `true` once allauth accepted it. Where the
 * shopper goes next is the auth plugin's `auth:change` chain.
 */
export function usePasswordReauthentication(success: () => ToastInput) {
  const { reauthenticate } = useAllAuthAuthentication();
  const toast = useToast();

  const loading = signal(false);

  async function submit(password: string): Promise<boolean> {
    try {
      loading.set(true);
      await reauthenticate({ password });
      toast.add(success());
      return true;
    } catch (error) {
      handleAllAuthClientError(error);
      return false;
    } finally {
      loading.set(false);
    }
  }

  return { loading, submit };
}
