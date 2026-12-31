import { signal } from '@angular/core';
import * as z from 'zod';
import { reactiveState } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { useToast } from '@ui/toast/use-toast';
import { tryAdvanceToPendingFlow } from '@app/utils/auth';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useAuthAddress } from './use-auth-address';
import { useAuthEmailSchema } from './use-auth-email-schema';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import { useMarketingOptOut } from './use-marketing-opt-out';
import type { ToastInput } from './use-recovery-codes';

/**
 * Starting a sign-up by passkey with an email. Allauth answers with the
 * next step pending (creating the passkey, or confirming the email first):
 * that is progress, not a failure (`tryAdvanceToPendingFlow`). `created`
 * is an optional toast for a request that went through without a pending
 * step; `onSignedUp` runs then. `marketingOptOut` is the refusal box
 * (`MarketingOptOut`), which the drawing binds.
 */
export function useSignUpByPasskey(options: { created?: () => ToastInput; onSignedUp: () => void }) {
  const { signUpByPasskey } = useAllAuthAuthentication();
  const toast = useToast();

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = useRoute().path;

  const address = useAuthAddress();
  const loading = signal(false);
  const hasError = signal(false);
  const { marketingOptOut } = useMarketingOptOut();

  const schema = z.object({ email: useAuthEmailSchema() });
  type Schema = z.output<typeof schema>;

  const state = reactiveState<Partial<Schema>>({ email: undefined });

  useKeepTypedBeforeHydration(state);

  async function onSubmit(event: FormSubmitEvent<Schema>): Promise<void> {
    try {
      loading.set(true);
      hasError.set(false);
      address.set(event.data.email);

      await signUpByPasskey({ ...event.data, marketing_opt_out: marketingOptOut() });

      if (options.created) toast.add(options.created());
      options.onSignedUp();
    } catch (error) {
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return;
      hasError.set(true);
      handleAllAuthClientError(error);
    } finally {
      loading.set(false);
    }
  }

  return { schema, state, loading, hasError, marketingOptOut, onSubmit };
}
