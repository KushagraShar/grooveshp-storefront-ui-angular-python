import type { AppError } from '@core/error';
import type { FetchContext, FetchResponse } from '@core/http';
import type { AllAuthResponse, AllAuthResponseError } from '@shared/types/all-auth';
import { onAllAuthResponse, onAllAuthResponseError } from '@app/utils/auth';
import type { AuthChangeMeta } from '@app/utils/auth';
import { useSameShopper } from './use-same-shopper';

/**
 * The hooks of an allauth request that tell the app what its answer says of the
 * session (`auth:change`): spread `authChange()` into the request's options as
 * it is sent.
 *
 * An answer that comes once another shopper has the tab, or none, says nothing
 * of them. Taken for theirs, an expired session from before a sign-in would
 * clear the new one.
 */
export function useAuthChange() {
  const askedByShopper = useSameShopper();
  return (meta: AuthChangeMeta = {}) => {
    const sameShopper = askedByShopper();
    return {
      async onResponse({ response }: FetchContext & { response: FetchResponse<AllAuthResponse> }) {
        if (sameShopper()) await onAllAuthResponse(response, meta);
      },
      async onResponseError({ response }: FetchContext & { response: FetchResponse<AppError<AllAuthResponseError>> }) {
        if (sameShopper()) await onAllAuthResponseError(response, meta);
      },
    };
  };
}
