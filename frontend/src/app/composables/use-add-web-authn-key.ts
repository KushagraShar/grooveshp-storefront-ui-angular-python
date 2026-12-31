import { computed, signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { log } from '@core/log';
import { navigateTo } from '@core/routing/navigation';
import { useToast } from '@ui/toast/use-toast';
import { useAuthStore } from '@app/stores/auth';
import { handleAllAuthClientError, isAllAuthClientError } from '@app/utils/error';
import { createWebAuthnCredential } from '@app/utils/webauthn';
import useAllAuthAccount from './use-all-auth-account';
import type { ToastInput } from './use-recovery-codes';

/** Why the browser, not allauth, did not make the key. */
export type WebAuthnFailure = 'cancelled' | 'registered' | 'other';

/**
 * Add a passkey or a security key: allauth's creation options go to the
 * browser, the credential comes back under the name given. A key made to
 * sign in on its own (a passkey, allauth's `passwordless`) is offered
 * only where the store lets passkeys sign in (`passkeyLogin`).
 *
 * When the key is the account's first second factor allauth also makes
 * recovery codes, and the shopper is sent to see them; otherwise to
 * `listRoute`. A failure says which it was in the shopper's language:
 * allauth's refusals by their codes, the browser's by the two it names
 * (cancelled or timed out; a key already here), never the browser's
 * English message. `add` resolves `true` once the key is added.
 *
 * The name is required and at most 255 characters here; allauth's add
 * form takes any name or none (`allauth/mfa/webauthn/forms.py`,
 * `_BaseAddWebAuthnForm.name` is `CharField(required=False)`), so both
 * limits are this form's own.
 */
export function useAddWebAuthnKey(options: {
  /** Where the shopper lands after adding a key that made no recovery codes. */
  listRoute: Parameters<ReturnType<typeof useLocalePath>>[0];
  added: () => ToastInput;
  failed: (failure: WebAuthnFailure) => string;
}) {
  const { t } = useApp().$i18n;
  const { getWebAuthnCreateOptions, addWebAuthnCredential } = useAllAuthAccount();
  const { config } = useAuthStore();
  const toast = useToast();
  const localePath = useLocalePath();

  const passkeyLogin = computed(() => config()?.mfa?.passkey_login_enabled ?? false);

  const schema = z.object({
    name: z
      .string()
      .trim()
      .min(1, t('validation.required'))
      .max(255, t('validation.max', { max: 255 })),
    passwordless: z.boolean(),
  });
  type Values = z.output<typeof schema>;

  function failureOf(error: unknown): WebAuthnFailure {
    if (error instanceof DOMException && error.name === 'NotAllowedError') return 'cancelled';
    if (error instanceof DOMException && error.name === 'InvalidStateError') return 'registered';
    return 'other';
  }

  const loading = signal(false);

  async function add(values: Values): Promise<boolean> {
    loading.set(true);
    try {
      const created = await getWebAuthnCreateOptions(values.passwordless);
      const credential = await createWebAuthnCredential(created?.data.creation_options.publicKey);
      const response = await addWebAuthnCredential({ name: values.name.trim(), credential });
      toast.add(options.added());
      await navigateTo(
        (response?.meta as { recovery_codes_generated?: boolean } | undefined)?.recovery_codes_generated
          ? localePath('account-2fa-recovery-codes')
          : localePath(options.listRoute),
      );
      return true;
    } catch (error) {
      if (isAllAuthClientError(error)) {
        handleAllAuthClientError(error);
        return false;
      }
      log.error({ action: 'webauthn:add', error });
      toast.add({ title: options.failed(failureOf(error)), color: 'error' });
      return false;
    } finally {
      loading.set(false);
    }
  }

  return { schema, passkeyLogin, loading, add };
}
