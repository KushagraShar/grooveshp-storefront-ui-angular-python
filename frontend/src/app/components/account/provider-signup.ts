import { Component, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { useProviderSignup } from '@app/composables/use-provider-signup';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './provider-signup.i18n';

@Component({
  selector: 'app-account-provider-signup',
  imports: [MarketingOptOut, UiButton, UiCheckbox, UiForm, UiFormField, UiInput, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './provider-signup.html',
})
export class AccountProviderSignup {
  readonly providerSignup = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Account/ProviderSignup', MESSAGES);
  protected readonly localePath = useLocalePath();

  protected readonly providerSignupState = useProviderSignup({
    success: () => ({ title: this.i18n.t('success'), color: 'success' }),
    onSignedUp: () => this.providerSignup.emit(),
  });

  protected readonly onSubmit = (event: FormSubmitEvent<{ email: string }>) =>
    this.providerSignupState.submit(event.data);
}
