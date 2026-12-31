import { Component, computed, input, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiSeparator } from '@ui/separator/separator';
import { FormStreetInput } from '@app/components/form/street-input';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBusinessProfile } from '@app/composables/use-business-profile';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './business.i18n';

@Component({
  selector: 'app-webside-storefront-account-business',
  imports: [
    FormStreetInput,
    UiAlert,
    UiButton,
    UiCard,
    UiForm,
    UiFormField,
    UiInput,
    UiSeparator,
    UiSlot,
    WebsideAccountAreaPageWrapper,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './business.html',
})
export class WebsideStorefrontAccountBusiness {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly cx = cx;

  private readonly form = viewChild<UiForm>('formRef');

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Account/Business', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const { schema, state, profile, isSubmitting, save: onSubmit } = await useBusinessProfile({ t, form: this.form });
    const statusColor = computed(() => {
      switch (profile()?.status) {
        case 'APPROVED':
          return 'success' as const;
        case 'PENDING':
          return 'warning' as const;
        default:
          return 'error' as const;
      }
    });
    return { t, schema, state, profile, isSubmitting, onSubmit, statusColor };
  });
}
