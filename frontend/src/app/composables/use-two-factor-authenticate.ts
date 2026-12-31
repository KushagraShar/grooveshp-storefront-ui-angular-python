import { computed, signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { reactiveState, toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { useToast } from '@ui/toast/use-toast';
import { AuthenticatorType } from '@shared/constants/index';
import type { AuthenticatorTypeValues } from '@shared/types/all-auth';
import { useAuthStore } from '@app/stores/auth';
import { tryAdvanceToPendingFlow } from '@app/utils/auth';
import { handleAllAuthClientError, isWrongCodeClientError } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useCodeEntry } from './use-code-entry';
import type { CodeInput } from './use-code-entry';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import type { ToastInput } from './use-recovery-codes';

/**
 * Answering allauth's second-factor challenge (`mfa_authenticate`) with a
 * code from the authenticator app (six digits, `MFA_TOTP_DIGITS` in the
 * Django settings) or a recovery code (eight, allauth's
 * `MFA_RECOVERY_CODE_DIGITS` default, not overridden there), sent as
 * `useCodeEntry` sends every code.
 *
 * The digits go into `code` (the pin boxes); `recoveryInOneField` makes a
 * recovery code a single text field instead (`recoveryCode`). Where the
 * shopper is sent afterwards belongs to the auth plugin's `auth:change`
 * chain; a further pending step is followed (`tryAdvanceToPendingFlow`),
 * a wrong code keeps the same flow pending and shows `showError`.
 *
 * `input` gives the component's code input.
 * `onAuthenticated` runs once the shopper is through.
 */
export function useTwoFactorAuthenticate(options: {
  input: CodeInput;
  authenticatorType: MaybeSignal<AuthenticatorTypeValues>;
  recoveryInOneField: boolean;
  lengthMessage: (digits: number) => string;
  success: () => ToastInput;
  onAuthenticated?: () => void;
}) {
  const { t } = useApp().$i18n;
  const { twoFaAuthenticate } = useAllAuthAuthentication();
  const toast = useToast();
  const { session } = useAuthStore();

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = useRoute().path;

  const isRecovery = computed(() => toValue(options.authenticatorType) === AuthenticatorType.RECOVERY_CODES);
  const codeLength = computed(() => (isRecovery() ? 8 : 6));

  const code = signal<string[]>([]);
  const recoveryCode = signal('');
  // A pasted recovery code may bring white space with it.
  const codeString = computed(() =>
    options.recoveryInOneField && isRecovery() ? recoveryCode().replace(/\s/g, '') : code().join(''),
  );

  // The recovery code's text field and the pin boxes are both named `code`.
  useKeepTypedBeforeHydration(
    reactiveState({ code: options.recoveryInOneField && isRecovery() ? recoveryCode : code }),
  );

  const schema = computed(() =>
    z.object({
      code: z.string().min(1, t('validation.required')).length(codeLength(), options.lengthMessage(codeLength())),
    }),
  );

  /** Resolves `true` for a wrong code. */
  async function authenticate(value: string): Promise<boolean> {
    try {
      const response = await twoFaAuthenticate({ code: value });

      session.set(response?.data);

      toast.add(options.success());
      options.onAuthenticated?.();
      return false;
    } catch (error) {
      // A wrong code keeps the same mfa_authenticate flow pending (same
      // route), so tryAdvanceToPendingFlow returns false and the error shows.
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return false;
      handleAllAuthClientError(error);
      return isWrongCodeClientError(error);
    }
  }

  const { hasError: showError, submit: onSubmit } = useCodeEntry({
    input: options.input,
    value: () => codeString(),
    clear: () => {
      code.set([]);
      recoveryCode.set('');
    },
    length: codeLength,
    send: authenticate,
    sendWhenFilled: true,
    mailed: false,
  });

  return { isRecovery, codeLength, code, recoveryCode, codeString, schema, showError, onSubmit };
}
