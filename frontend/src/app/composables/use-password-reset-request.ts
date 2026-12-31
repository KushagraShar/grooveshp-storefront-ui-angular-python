import { signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAuthentication from './use-all-auth-authentication';

/**
 * Asking for the password-reset email, apart from its drawing
 * (`Account/Password/ResetForm` and the tenants' own). Django answers the
 * same whether or not the address has an account, so `request` reports
 * only whether the request went through; what the shopper is told then is
 * the drawing's own.
 */
export function usePasswordResetRequest() {
  const { passwordRequest } = useAllAuthAuthentication();
  const { t } = useApp().$i18n;

  const loading = signal(false);
  const hasError = signal(false);

  const schema = z.object({
    email: z.email({
      error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.email.valid')),
    }),
  });

  async function request(email: string): Promise<boolean> {
    try {
      loading.set(true);
      hasError.set(false);
      await passwordRequest({ email });
      return true;
    } catch (error) {
      hasError.set(true);
      handleAllAuthClientError(error);
      return false;
    } finally {
      loading.set(false);
    }
  }

  return { schema, loading, hasError, request };
}
