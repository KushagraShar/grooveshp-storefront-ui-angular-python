import { computed, signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { reactiveState } from '@core/reactivity';
import { useRouter } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { useToast } from '@ui/toast/use-toast';
import { isBadResponseError } from '@shared/utils/all-auth-error-guards';
import {
  dailyLimitOf,
  handleAllAuthClientError,
  isAllAuthClientError,
  isConflictClientError,
  isWrongCodeClientError,
} from '@app/utils/error';
import type { DailyLimit } from '@app/utils/error';
import { useAddedEmail } from './use-added-email';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useCodeEntry } from './use-code-entry';
import type { CodeInput } from './use-code-entry';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';

/**
 * Confirming the email with the six-digit code allauth mailed
 * (`Storefront/Auth/VerifyEmail` and the tenants' own): the pin input's
 * digits, the form's schema, and the request, sent as `useCodeEntry` sends
 * every code. A confirmed address (allauth answers 200, or 401 when it
 * confirmed without signing the shopper in) toasts and goes to the
 * account. allauth's 409 means nothing is pending: `ended` then says so
 * (`AuthStepEnded`). Its `email_taken` means the code was right but the
 * address is another account's: `taken` says so (`AuthEmailTaken`). A daily
 * limit of the address is `limit` (`AuthDailyLimit`): past the one on wrong
 * codes none is asked (`codesUsedUp`), past the one on emails the last code
 * still works and only a new one cannot be sent.
 *
 * A signed-in shopper is verifying an address they added or resent from
 * their email addresses (`useEmailAddresses`, which keeps it in
 * `useAddedEmail`): `addsAddress` says so, and a confirmed one goes back
 * there. Django then makes it the account's email (`ACCOUNT_CHANGE_EMAIL`),
 * ends the shopper's other sessions and answers this one with a new access
 * token, which the proxy keeps (`processAllAuthSession`).
 *
 * `startOver` is for a corrected address, which has a code of its own: what is
 * answered after it about the one before is left out. `corrections` counts them,
 * the `key` of a page's `AuthResendCode`.
 *
 * `lengthMessage` is the "the code has six digits" sentence and
 * `successDescription` the success toast's line, each in the drawing's own
 * words; `successIcon` dresses that toast.
 */
export function useVerifyEmail(options: {
  input: CodeInput;
  lengthMessage: () => string;
  successDescription: () => string;
  successIcon?: string;
}) {
  const { emailVerify } = useAllAuthAuthentication();
  const { t } = useApp().$i18n;
  const toast = useToast();
  const localePath = useLocalePath();
  const router = useRouter();
  // Read once: a confirmed sign-up signs the shopper in.
  const addsAddress = useUserSession().loggedIn();
  const added = useAddedEmail();

  const ended = signal(false);
  const taken = signal(false);
  const limit = signal<DailyLimit | undefined>(undefined);
  const codesUsedUp = computed(() => limit() === 'code_attempts_used_up');
  const corrections = signal(0);
  const code = signal<string[]>([]);
  const codeString = computed(() => code().join(''));

  const schema = z.object({
    key: z.string().min(1, t('validation.required')).length(6, options.lengthMessage()),
  });

  useKeepTypedBeforeHydration(reactiveState({ key: code }));

  /** Resolves `true` for a wrong code. */
  async function verify(key: string): Promise<boolean> {
    const asked = corrections();
    try {
      ended.set(false);
      taken.set(false);

      const data = await emailVerify({ key });

      if (data && [200, 401].includes(data.status)) {
        toast.add({
          title: t('auth.email.verified'),
          description: options.successDescription(),
          color: 'success',
          icon: options.successIcon,
        });

        added.set('');
        await router.push(localePath(addsAddress ? 'account-email' : 'account'));
      }
      return false;
    } catch (error) {
      if (corrections() !== asked) return false;
      if (isConflictClientError(error)) {
        ended.set(true);
        return false;
      }
      if (
        isAllAuthClientError(error) &&
        isBadResponseError(error.data) &&
        error.data.data.errors?.some(({ code }) => code === 'email_taken')
      ) {
        taken.set(true);
        return false;
      }
      const reached = dailyLimitOf(error);
      if (reached) {
        limit.set(reached);
        return false;
      }
      // The page's alert is about the code: a request turned away unread
      // (throttled, too many tries, no answer) is the toast's alone.
      handleAllAuthClientError(error);
      return isWrongCodeClientError(error);
    }
  }

  const {
    hasError,
    submit: onSubmit,
    forget,
  } = useCodeEntry({
    input: options.input,
    value: () => codeString(),
    clear: () => {
      code.set([]);
    },
    length: 6,
    send: verify,
    sendWhenFilled: true,
    mailed: true,
  });

  function startOver(): void {
    corrections.update((n) => n + 1);
    forget();
    ended.set(false);
    taken.set(false);
    limit.set(undefined);
  }

  return {
    addsAddress,
    code,
    codeString,
    hasError,
    ended,
    taken,
    limit,
    codesUsedUp,
    corrections,
    schema,
    onSubmit,
    startOver,
  };
}
