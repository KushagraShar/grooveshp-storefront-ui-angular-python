import { computed, signal } from '@angular/core';
import DOMPurify from 'isomorphic-dompurify';
import { useApp } from '@core/app-context';
import { useAsyncData } from '@core/async-data';
import { useLocalePath } from '@core/i18n';
import { watchEffect } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useToast } from '@ui/toast/use-toast';
import { handleAllAuthClientError, isWrongCodeClientError } from '@app/utils/error';
import useAllAuthAccount from './use-all-auth-account';
import { useCodeEntry } from './use-code-entry';
import type { CodeInput } from './use-code-entry';
import { useCopy } from './use-copy';
import type { ToastInput } from './use-recovery-codes';
import { useSetupScope } from './use-setup-scope';

/**
 * Turning the authenticator app on: allauth's secret and its QR code
 * (`GET authenticators/totp/svg`, which allauth answers with a 404 that
 * carries the secret while no app is set up: `ManageTOTPView.get`,
 * `headless/mfa/views.py`; the shopper goes back to the Security page when the
 * request fails), the six digits typed from the app, and the activation.
 * `messages` is each drawing's own wording.
 *
 * The code is six digits, as allauth is configured to make them
 * (`MFA_TOTP_DIGITS`, the Django settings), sent as `useCodeEntry` sends
 * every code (`activate()`, and by itself on the sixth digit); `onActivated`
 * runs once the app is linked. `input` gives the component's code input.
 */
export async function useTotpActivation(options: {
  input: CodeInput;
  messages: {
    copied: () => string;
    activated: () => ToastInput;
  };
  onActivated: () => void;
}) {
  const nuxtApp = useApp();
  const { activateTotp, totpAuthenticatorStatus } = useAllAuthAccount();
  const toast = useToast();
  const localePath = useLocalePath();
  const { copy, isSupported } = useCopy();

  // A digit taken out leaves `undefined` in its box.
  const code = signal<(number | undefined)[]>([]);
  const inPageScope = useSetupScope();

  const { submitting: loading, submit: activate } = useCodeEntry({
    input: options.input,
    value: () => code().join(''),
    clear: () => {
      code.set([]);
    },
    length: 6,
    send: async (value) => {
      try {
        await activateTotp({ code: value });
        toast.add(options.messages.activated());
        options.onActivated();
        await navigateTo(localePath('account-security'));
        return false;
      } catch (failure) {
        handleAllAuthClientError(failure);
        return isWrongCodeClientError(failure);
      }
    },
    sendWhenFilled: true,
    mailed: false,
  });

  const { data, error, status } = await useAsyncData('totpAuthenticatorStatus', () => totpAuthenticatorStatus(), {
    getCachedData(key) {
      return nuxtApp.payload.data[key] || nuxtApp.static.data[key];
    },
  });

  // allauth answers 200 for a shopper who already has the app (the status of
  // it, nothing to enrol with), Django's own view 404 with the secret and the
  // QR code for one who has none.
  const setup = computed(() => {
    const answer = data();
    return answer?.status === 404 ? answer : undefined;
  });
  const meta = computed(() => setup()?.meta);
  const totpSecret = computed(() => meta()?.secret ?? '');
  const totpSvg = computed(() =>
    meta() ? DOMPurify.sanitize(meta()!.totp_svg ?? '', { USE_PROFILES: { svg: true } }) : '',
  );

  inPageScope(() => {
    watchEffect(async () => {
      if (error() || data()?.status === 200) {
        await navigateTo(localePath('account-security'));
      }
    });
  });

  const isCodeComplete = computed(() => code().join('').length === 6);

  async function copySecret() {
    if (await copy(totpSecret())) toast.add({ title: options.messages.copied(), color: 'success' });
  }

  return { status, isSupported, totpSecret, totpSvg, code, loading, isCodeComplete, copySecret, activate };
}
