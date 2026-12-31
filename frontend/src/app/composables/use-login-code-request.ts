import { signal } from '@angular/core';
import * as z from 'zod';
import { reactiveState } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { useToast } from '@ui/toast/use-toast';
import { tryAdvanceToPendingFlow } from '@app/utils/auth';
import { dailyLimitOf, handleAllAuthClientError } from '@app/utils/error';
import type { DailyLimit } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useAuthAddress } from './use-auth-address';
import { useAuthEmailSchema } from './use-auth-email-schema';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import type { ToastInput } from './use-recovery-codes';

/**
 * Asking for a one-time sign-in code by email. Allauth accepts the request
 * and emails the code (`RequestLoginCodeView.post`,
 * `headless/account/views.py`), then signals the next step as a 401 with
 * `login_by_code` pending, which the app's fetch throws: that is success,
 * not a failure, so the shopper moves on to the confirm step
 * (`tryAdvanceToPendingFlow`) and is told the code is on its way
 * (`sent`). `onRequested` runs either way. A daily limit of the address is
 * `limit` (`AuthDailyLimit`), in place of the general error, and stays while
 * that address is sent again: nothing is asked about it. Another one is.
 */
export function useLoginCodeRequest(options: { sent: () => ToastInput; onRequested: () => void }) {
  const { requestLoginCode } = useAllAuthAuthentication();
  const toast = useToast();

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = useRoute().path;

  const address = useAuthAddress();
  const loading = signal(false);
  const hasError = signal(false);
  const limit = signal<DailyLimit | undefined>(undefined);

  const schema = z.object({ email: useAuthEmailSchema() });
  type Schema = z.output<typeof schema>;

  const state = reactiveState<Partial<Schema>>({ email: undefined });

  useKeepTypedBeforeHydration(state);

  async function onSubmit(event: FormSubmitEvent<Schema>) {
    if (limit() && event.data.email === address()) return;
    try {
      loading.set(true);
      hasError.set(false);
      limit.set(undefined);
      address.set(event.data.email);
      await requestLoginCode(event.data);

      toast.add(options.sent());
      options.onRequested();
    } catch (error) {
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) {
        toast.add(options.sent());
        options.onRequested();
        return;
      }
      limit.set(dailyLimitOf(error));
      if (limit()) return;
      hasError.set(true);
      handleAllAuthClientError(error);
    } finally {
      loading.set(false);
    }
  }

  return { schema, state, loading, hasError, limit, onSubmit };
}
