import { signal } from '@angular/core';
import * as z from 'zod';
import { reactiveState } from '@core/reactivity';
import { useToast } from '@ui/toast/use-toast';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useAuthAddress } from './use-auth-address';
import { useAuthEmailSchema } from './use-auth-email-schema';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import { useMarketingOptOut } from './use-marketing-opt-out';
import type { ToastInput } from './use-recovery-codes';

/**
 * The last step of signing up through a social provider: the email the
 * account will use (the provider's, editable) and the terms. `success` is the
 * toast once allauth has the address; `onSignedUp` runs then.
 *
 * `acceptedTerms` is the terms checkbox, which the drawing binds. `submit`
 * itself refuses without it, so a submit that does not come from the
 * (disabled) button, such as `form.requestSubmit()`, cannot make an account.
 * `marketingOptOut` is the refusal box (`MarketingOptOut`).
 */
export function useProviderSignup(options: { success: () => ToastInput; onSignedUp: () => void }) {
  const { providerSignup } = useAllAuthAuthentication();
  const toast = useToast();

  const address = useAuthAddress();
  const loading = signal(false);
  const acceptedTerms = signal(false);
  const { marketingOptOut } = useMarketingOptOut();

  const schema = z.object({ email: useAuthEmailSchema() });
  const state = reactiveState<Partial<z.output<typeof schema>>>({ email: undefined });

  useKeepTypedBeforeHydration(state);

  async function submit(values: { email: string }) {
    if (!acceptedTerms()) return;
    try {
      loading.set(true);
      address.set(values.email);
      await providerSignup({ ...values, marketing_opt_out: marketingOptOut() });
      toast.add(options.success());
      options.onSignedUp();
    } catch (error) {
      handleAllAuthClientError(error);
    } finally {
      loading.set(false);
    }
  }

  return { schema, state, loading, acceptedTerms, marketingOptOut, submit };
}
