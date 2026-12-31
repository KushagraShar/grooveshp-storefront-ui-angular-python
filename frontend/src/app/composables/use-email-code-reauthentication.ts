import { computed, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useRouter } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { useToast } from '@ui/toast/use-toast';
import { returnPath } from '@app/utils/auth';
import {
  dailyLimitOf,
  handleAllAuthClientError,
  isConflictClientError,
  isWrongCodeClientError,
} from '@app/utils/error';
import type { DailyLimit } from '@app/utils/error';
import { maskEmail } from '@app/utils/str';
import useAllAuthAuthentication from './use-all-auth-authentication';
import type { ToastInput } from './use-recovery-codes';

/**
 * Confirming a security change with a code mailed to the shopper's own
 * address (allauth's `reauthenticate_by_code` step). Three calls: `requestCode`
 * asks for the mail and moves on to the step that takes it, `confirm` sends
 * the six digits (the `send` the caller gives `useCodeEntry`: it toasts
 * `success`, and resolves `true` for a wrong code), `resend` asks
 * again. A daily limit of the address is `limit` (`AuthDailyLimit`), and no
 * code is asked. Where the shopper goes after a confirmed code is the auth plugin's
 * `auth:change` chain.
 *
 * The address is the one the shopper signed in with: allauth lists the
 * verified addresses it will mail in the 401's `recipients`, but that 401 is
 * gone after a reload, and a signed-in account always has a verified address
 * (an unverified one cannot sign in), so the account's own is the one asked.
 */
export function useEmailCodeReauthentication() {
  const { requestReauthenticationCode, confirmReauthenticationCode, resendReauthenticationCode } =
    useAllAuthAuthentication();
  const { user } = useUserSession();
  const toast = useToast();
  const router = useRouter();
  const localePath = useLocalePath();

  const maskedAddress = computed(() => maskEmail(user()?.email ?? ''));

  // Carried on to the next step only as a path of this store.
  const next = returnPath(router.currentRoute().query.next);
  const stepRoute = (name: 'account-reauthenticate-code' | 'account-reauthenticate-code-confirm') =>
    localePath({ name, query: next ? { next } : undefined });

  const sending = signal(false);
  const limit = signal<DailyLimit | undefined>(undefined);

  async function requestCode(sent: () => ToastInput): Promise<boolean> {
    if (sending() || !user()?.email) return false;
    sending.set(true);
    try {
      await requestReauthenticationCode({ email: user()!.email });
      toast.add(sent());
      await router.push(stepRoute('account-reauthenticate-code-confirm'));
      return true;
    } catch (error) {
      handleAllAuthClientError(error);
      return false;
    } finally {
      sending.set(false);
    }
  }

  async function confirm(code: string, success: () => ToastInput, startOver: () => ToastInput): Promise<boolean> {
    try {
      await confirmReauthenticationCode({ code });
      toast.add(success());
      return false;
    } catch (error) {
      // No code is waiting for this answer (it expired, or the session
      // lost it): the way on is to ask for one.
      if (isConflictClientError(error)) {
        toast.add(startOver());
        await router.push(stepRoute('account-reauthenticate-code'));
        return false;
      }
      limit.set(dailyLimitOf(error));
      if (limit()) return false;
      // The page's alert is about the code: a request turned away unread
      // (throttled, too many tries, no answer) is the toast's alone.
      handleAllAuthClientError(error);
      return isWrongCodeClientError(error);
    }
  }

  return { maskedAddress, sending, limit, requestCode, confirm, resend: resendReauthenticationCode };
}
