import { signal } from '@angular/core';
import * as z from 'zod';
import { useI18n, useLocalePath } from '@core/i18n';
import { reactiveState } from '@core/reactivity';
import { useRouter } from '@core/routing/router';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { useToast } from '@ui/toast/use-toast';
import { Flows } from '@shared/constants/index';
import { handleAllAuthClientError, isAllAuthClientError } from '@app/utils/error';
import { createWebAuthnCredential } from '@app/utils/webauthn';
import useAllAuthAuthentication from './use-all-auth-authentication';
import useAuthInfo from './use-auth-info';
import { useAuthLinks } from './use-auth-links';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import type { ToastInput } from './use-recovery-codes';

/**
 * Creating the passkey a sign-up by passkey waits for, apart from its
 * drawing (`Account/Signup/CreatePasskeyForm` and the tenants' own): the
 * device's name (one to fifty characters), allauth's creation options,
 * the browser's credential and its registration. `created` is the
 * drawing's toast once the passkey is registered; `onCreated` runs then.
 *
 * When allauth no longer has that step pending (409, or another flow is
 * pending now) the shopper goes back to the start of the passkey sign-up;
 * any other refusal is allauth's, through `handleAllAuthClientError`.
 * One registration at a time (`isSubmitting`).
 */
export function useCreatePasskeyAtSignup(options: {
  t: ReturnType<typeof useI18n>['t'];
  created: () => ToastInput;
  onCreated: () => void;
}) {
  const { t } = options;
  const { getWebAuthnCreateOptionsAtSignup, signupWebAuthnCredential } = useAllAuthAuthentication();
  const toast = useToast();
  const localePath = useLocalePath();
  // Links between auth pages keep the destination the shopper came with.
  const { authLink } = useAuthLinks();
  const authInfo = useAuthInfo();
  const router = useRouter();

  const hasError = signal(false);
  const isSubmitting = signal(false);
  const deviceName = signal('');

  const schema = z.object({
    name: z
      .string()
      .min(1, t('validation.required'))
      .max(50, t('validation.max', { max: 50 })),
  });

  type Schema = z.output<typeof schema>;

  useKeepTypedBeforeHydration(reactiveState({ name: deviceName }));

  async function onSubmit(event: FormSubmitEvent<Schema>): Promise<void> {
    if (isSubmitting()) return;
    isSubmitting.set(true);
    try {
      hasError.set(false);

      const optResp = await getWebAuthnCreateOptionsAtSignup();
      const credential = await createWebAuthnCredential(optResp?.data.creation_options.publicKey);

      await signupWebAuthnCredential({
        name: event.data.name,
        credential,
      });

      toast.add(options.created());
      options.onCreated();
    } catch (error) {
      if (isAllAuthClientError(error)) {
        if (error.data.data.status === 409 || authInfo.pendingFlow?.id !== Flows.MFA_WEBAUTHN_SIGNUP) {
          await router.push(localePath(authLink('account-signup-passkey')));
          return;
        }
      }
      hasError.set(true);
      handleAllAuthClientError(error);
    } finally {
      isSubmitting.set(false);
    }
  }

  return { schema, deviceName, hasError, isSubmitting, onSubmit };
}
