import { useToast } from '@ui/toast/use-toast';
import { handleAllAuthClientError, isWrongCodeClientError } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import type { ToastInput } from './use-recovery-codes';

/**
 * Confirming a security change with a code from the authenticator app or
 * a recovery code (allauth's `mfa_reauthenticate` step): the `send` the
 * caller gives `useCodeEntry`. It toasts `success`, and resolves `true` for
 * a wrong code. Where the shopper goes next is the auth plugin's
 * `auth:change` chain.
 */
export function useCodeReauthentication(success: () => ToastInput) {
  const { twoFaReauthenticate } = useAllAuthAuthentication();
  const toast = useToast();

  return async (code: string): Promise<boolean> => {
    try {
      await twoFaReauthenticate({ code });
      toast.add(success());
      return false;
    } catch (error) {
      handleAllAuthClientError(error);
      return isWrongCodeClientError(error);
    }
  };
}
