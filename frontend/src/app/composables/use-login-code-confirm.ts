import { computed, signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { reactiveState } from '@core/reactivity';
import { useRouter } from '@core/routing/router';
import { useToast } from '@ui/toast/use-toast';
import { isNotAuthenticatedResponseError } from '@shared/utils/all-auth-error-guards';
import { tryAdvanceToPendingFlow } from '@app/utils/auth';
import {
  dailyLimitOf,
  handleAllAuthClientError,
  isAllAuthClientError,
  isConflictClientError,
  isWrongCodeClientError,
} from '@app/utils/error';
import type { DailyLimit } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useCodeEntry } from './use-code-entry';
import type { CodeInput } from './use-code-entry';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import type { ToastInput } from './use-recovery-codes';

/**
 * Confirming the one-time sign-in code allauth mailed: the pin input's six
 * digits, sent as `useCodeEntry` sends every code. A confirmed code signs the
 * shopper in and goes to the home page. A valid code on an account with
 * two-step verification does not finish the login: allauth consumes it and
 * answers 401 with `mfa_authenticate` pending, which is not an invalid
 * code, so the shopper moves on to the second-factor challenge. allauth's
 * 409 means nothing is pending: `ended` then says so (`AuthStepEnded`). A
 * daily limit of the address is `limit` (`AuthDailyLimit`), and no code is asked.
 * `onConfirmed` runs once the shopper is signed in.
 */
export function useLoginCodeConfirm(options: { input: CodeInput; welcome: () => ToastInput; onConfirmed: () => void }) {
  const { t } = useApp().$i18n;
  const { confirmLoginCode } = useAllAuthAuthentication();
  const toast = useToast();
  const localePath = useLocalePath();
  const router = useRouter();

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = router.currentRoute().path;

  const ended = signal(false);
  const limit = signal<DailyLimit | undefined>(undefined);
  const code = signal<string[]>([]);
  const codeString = computed(() => code().join(''));

  const schema = z.object({
    code: z.string().min(1, t('validation.required')).length(6, t('validation.code.length')),
  });
  useKeepTypedBeforeHydration(reactiveState({ code }));

  /** Resolves `true` for a wrong code. */
  async function confirm(value: string): Promise<boolean> {
    try {
      ended.set(false);

      await confirmLoginCode({ code: value });

      toast.add(options.welcome());
      options.onConfirmed();

      await router.push(localePath('index'));
      return false;
    } catch (error) {
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return false;
      if (isConflictClientError(error)) {
        ended.set(true);
        return false;
      }
      limit.set(dailyLimitOf(error));
      if (limit()) return false;
      // The page's alert is about the code: a request turned away unread
      // (throttled, too many tries, no answer) is the toast's alone. allauth
      // asking for this same step again says nothing in a toast, so the alert
      // says it, and the code stays.
      if (isAllAuthClientError(error) && isNotAuthenticatedResponseError(error.data)) hasError.set(true);
      handleAllAuthClientError(error);
      return isWrongCodeClientError(error);
    }
  }

  const { hasError, submit: onSubmit } = useCodeEntry({
    input: options.input,
    value: () => codeString(),
    clear: () => {
      code.set([]);
    },
    length: 6,
    send: confirm,
    sendWhenFilled: true,
    mailed: true,
  });

  return { code, codeString, hasError, ended, limit, schema, onSubmit };
}
