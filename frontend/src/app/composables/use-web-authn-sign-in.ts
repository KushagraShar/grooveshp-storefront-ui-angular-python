import { signal } from '@angular/core';
import { log } from '@core/log';
import { useRouter } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { useToast } from '@ui/toast/use-toast';
import { requestIdOf } from '@shared/utils/error';
import { useAuthStore } from '@app/stores/auth';
import { useCartStore } from '@app/stores/cart';
import { rememberSignInReturn } from '@app/utils/auth';
import { getWebAuthnCredential } from '@app/utils/webauthn';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useApiError } from './use-api-error';
import type { ToastInput } from './use-recovery-codes';

/**
 * Signing in with a passkey from the sign-in page: the browser's key
 * prompt, then allauth's login. Any session the visitor held is cleared
 * first, the page is remembered as `next`, and the cart is read again
 * once the shopper is in. A failure is reported through `useApiError`
 * under `title`/`fallback`. `onSettled` runs when the attempt ends, in
 * either case.
 */
export function usePasskeyLogin(options: { title: () => string; fallback: () => string; onSettled?: () => void }) {
  const { getWebAuthnRequestOptionsForLogin, loginUsingWebAuthn } = useAllAuthAuthentication();
  const router = useRouter();
  const { notify } = useApiError();
  const { clear } = useUserSession();
  const { session } = useAuthStore();
  const { refreshCart } = useCartStore();

  const loading = signal(false);

  async function login() {
    try {
      loading.set(true);
      await rememberSignInReturn(router);

      await clear();

      const requested = await getWebAuthnRequestOptionsForLogin();
      const credential = await getWebAuthnCredential(requested?.data.request_options.publicKey);
      const response = await loginUsingWebAuthn({ credential });
      session.set(response?.data);
      await refreshCart();
    } catch (error) {
      log.error({ action: 'webauthn:login', error, requestId: requestIdOf(error) });
      notify('webauthn:login', error, { title: options.title(), fallback: options.fallback() });
    } finally {
      loading.set(false);
      options.onSettled?.();
    }
  }

  return { loading, login };
}

/**
 * A second-factor or re-authentication challenge answered with a key:
 * `authenticate` is allauth's `mfa_authenticate` step of a sign-in,
 * `reauthenticate` the confirmation before a security change. Start it
 * from the shopper's click (`submit`). A failure sets `failed`, for the
 * page to say so, and is logged; `onDone` runs once the key was accepted.
 */
export function useWebAuthnChallenge(
  kind: 'authenticate' | 'reauthenticate',
  options: { success: () => ToastInput; onDone?: () => void },
) {
  const authentication = useAllAuthAuthentication();
  const toast = useToast();
  const { session } = useAuthStore();

  const loading = signal(false);
  const failed = signal(false);

  const requestOptions =
    kind === 'authenticate'
      ? authentication.getWebAuthnRequestOptionsForAuthentication
      : authentication.getWebAuthnRequestOptionsForReauthentication;
  const answer =
    kind === 'authenticate' ? authentication.authenticateUsingWebAuthn : authentication.reauthenticateUsingWebAuthn;

  async function submit(): Promise<void> {
    try {
      loading.set(true);
      failed.set(false);

      const requested = await requestOptions();
      const credential = await getWebAuthnCredential(requested?.data.request_options.publicKey);
      const response = await answer({ credential });

      session.set(response?.data);

      toast.add(options.success());
      options.onDone?.();
    } catch (error) {
      log.error({ action: `webauthn:${kind}`, error, requestId: requestIdOf(error) });
      failed.set(true);
    } finally {
      loading.set(false);
    }
  }

  return { loading, failed, submit };
}
