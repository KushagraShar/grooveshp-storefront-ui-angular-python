import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import type * as z from 'zod';
import { useI18n } from '@core/i18n';
import { reactiveState, watch } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { useToast } from '@ui/toast/use-toast';
import { zBusinessProfileWriteRequest } from '@shared/openapi/zod.gen';
import { isValidGreekAfm } from '@shared/utils/afm';
import { $api } from '@app/utils/api';
import { useApi } from './use-api';
import { useApiFormErrors } from './use-api-form-errors';
import type { ApiErrorForm } from './use-api-form-errors';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import { useSetupScope } from './use-setup-scope';

/**
 * The shopper's wholesale (B2B) profile, apart from its drawing
 * (`Storefront/Account/Business` and the tenants' own): the profile as
 * Django holds it, the company-details form over it, and the save.
 *
 * A shopper with no profile yet gets a 404 (`absent`): the form starts
 * blank. The schema is the generated contract, tightened with the
 * client-side ΑΦΜ checksum (mirror of Django's `b2b/validators.py`) so the
 * shopper gets an inline error instead of a 400 round trip. `reset` puts the
 * saved details back in the form. A failed save
 * puts Django's field errors under their inputs (`form` is the `ui-form`) and
 * says the rest in a toast. Call it where `await` is allowed:
 * the profile is read before it returns.
 */
export async function useBusinessProfile(options: {
  t: ReturnType<typeof useI18n>['t'];
  form: Signal<ApiErrorForm | null | undefined>;
}) {
  const { t } = options;
  const toast = useToast();
  const inPageScope = useSetupScope();
  const { reportFailure } = useApiFormErrors(options.form, { fields: () => Object.keys(schema.shape) });

  const schema = zBusinessProfileWriteRequest
    .extend({
      vatId: zBusinessProfileWriteRequest.shape.vatId.refine(isValidGreekAfm, {
        error: t('validation.billing_vat.checksum'),
      }),
    })
    .superRefine(
      (data, ctx) => {
        // The address is optional; one with a street says its number or that it
        // has none, as every address does (`FormStreetInput` asks).
        if (data.billingStreet?.trim() && !data.billingStreetNumber?.trim()) {
          ctx.addIssue({ path: ['billingStreetNumber'], code: 'custom', message: t('validation.required') });
        }
        // Asked with the other fields, not once they are all right.
      },
      { when: () => true },
    );
  type Schema = z.output<typeof schema>;

  const state = reactiveState<Partial<Schema>>({});
  useKeepTypedBeforeHydration(state, ({ billingStreet }) => {
    // The street's field holds the whole line: the saved number was the old one's.
    if (billingStreet !== undefined) state.billingStreetNumber = '';
  });

  const {
    data: profile,
    error,
    refresh,
  } = await useApi('/api/b2b/profile', {
    key: 'account:b2b-profile',
    headers: useRequestHeaders(),
  });

  const absent = computed(() => error()?.status === 404);

  function reset() {
    const saved = profile();
    state.companyName = saved?.companyName;
    state.vatId = saved?.vatId;
    state.taxOffice = saved?.taxOffice;
    state.activity = saved?.activity;
    state.billingStreet = saved?.billingStreet || undefined;
    state.billingStreetNumber = saved?.billingStreetNumber || undefined;
    state.billingCity = saved?.billingCity || undefined;
    state.billingZipcode = saved?.billingZipcode || undefined;
  }

  inPageScope(() => watch(profile, reset, { immediate: true }));

  const isSubmitting = signal(false);

  async function save(event: FormSubmitEvent<Schema>) {
    if (isSubmitting()) return;
    isSubmitting.set(true);
    try {
      await $api('/api/b2b/profile', {
        method: 'PUT',
        headers: useRequestHeaders(),
        body: event.data,
      });
      toast.add({ title: t('submit.success'), color: 'success' });
      await refresh();
    } catch (error) {
      await reportFailure('business:update', error, { title: t('submit.error') });
    } finally {
      isSubmitting.set(false);
    }
  }

  return { schema, state, profile, error, absent, refresh, isSubmitting, save, reset };
}
