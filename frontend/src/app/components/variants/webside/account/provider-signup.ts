import { Component, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { useProviderSignup } from '@app/composables/use-provider-signup';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './provider-signup.i18n';

@Component({
  selector: 'app-webside-account-provider-signup',
  imports: [MarketingOptOut, UiButton, UiCheckbox, UiForm, UiFormField, UiInput, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './provider-signup.html',
})
export class WebsideAccountProviderSignup {
  readonly providerSignup = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  /**
   * The last step of signing up through a social provider: the email the
   * account will use and the terms, which the shopper accepts here as they
   * do on the email sign-up form, before the account is made.
   */
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/ProviderSignup', MESSAGES);

  protected readonly localePath = useLocalePath();

  protected readonly providerSignupState = useProviderSignup({
    success: () => ({ title: this.i18n.t('success.title'), color: 'success' }),
    onSignedUp: () => this.providerSignup.emit(),
  });

  protected readonly onSubmit = (event: FormSubmitEvent<{ email: string }>) =>
    this.providerSignupState.submit(event.data);
}
