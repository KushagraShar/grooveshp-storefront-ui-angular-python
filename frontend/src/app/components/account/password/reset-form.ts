import { Component, signal } from '@angular/core';
import type * as z from 'zod';
import { useLocalePath } from '@core/i18n';
import { reactiveState } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { usePasswordResetRequest } from '@app/composables/use-password-reset-request';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './reset-form.i18n';

type Schema = z.output<ReturnType<typeof usePasswordResetRequest>['schema']>;

@Component({
  selector: 'app-account-password-reset-form',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiInput, UiLink],
  host: { 'data-host': '' },
  templateUrl: './reset-form.html',
})
export class AccountPasswordResetForm {
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly i18n = useStoreI18n('components/Account/Password/ResetForm', MESSAGES);
  protected readonly passwordResetRequest = usePasswordResetRequest();
  protected readonly state = reactiveState<Partial<Schema>>({ email: undefined });

  // Said in place once the request went through: Django answers the same
  // whether or not the address has an account, and so does the page.
  protected readonly sent = signal(false);

  constructor() {
    useKeepTypedBeforeHydration(this.state);
  }

  protected async onSubmit(event: FormSubmitEvent<Schema>) {
    if (await this.passwordResetRequest.request(event.data.email)) this.sent.set(true);
  }
}
