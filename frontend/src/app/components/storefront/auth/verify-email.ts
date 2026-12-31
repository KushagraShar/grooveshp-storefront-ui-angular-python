import { Component, computed, input, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { AuthEmailTaken } from '@app/components/auth/email-taken';
import { AuthPanel } from '@app/components/auth/panel';
import { AuthResendCode } from '@app/components/auth/resend-code';
import { AuthStepEnded } from '@app/components/auth/step-ended';
import { useAddedEmail } from '@app/composables/use-added-email';
import useAllAuthAuthentication from '@app/composables/use-all-auth-authentication';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useVerifyEmail } from '@app/composables/use-verify-email';
import { useVerifyEmailChange } from '@app/composables/use-verify-email-change';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './verify-email.i18n';

@Component({
  selector: 'app-storefront-auth-verify-email',
  imports: [
    AuthDailyLimit,
    AuthEmailTaken,
    AuthPanel,
    AuthResendCode,
    AuthStepEnded,
    UiAlert,
    UiButton,
    UiForm,
    UiFormField,
    UiInput,
    UiPinInput,
  ],
  host: { 'data-host': '' },
  templateUrl: './verify-email.html',
})
export class StorefrontAuthVerifyEmail {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly allAuthAuthentication = useAllAuthAuthentication();
  protected readonly i18n = useStoreI18n('components/Storefront/Auth/VerifyEmail', MESSAGES);
  private readonly added = useAddedEmail();

  protected readonly verifyEmail = useVerifyEmail({
    input: () => this.codeInput(),
    lengthMessage: () => this.i18n.t('validation.code.length'),
    successDescription: () => this.i18n.t('success.description'),
    successIcon: 'i-lucide-circle-check',
  });

  protected readonly localePath = useLocalePath();

  protected readonly lead = computed(() => {
    if (this.verifyEmail.codesUsedUp()) return undefined;
    if (!this.verifyEmail.addsAddress) return this.i18n.t('lead');
    return this.added() ? this.i18n.t('added.lead', { email: this.added() }) : this.i18n.t('added.lead_unnamed');
  });

  protected readonly verifyEmailChange = useVerifyEmailChange({
    addsAddress: this.verifyEmail.addsAddress,
    changed: this.verifyEmail.startOver,
    messages: {
      required: () => this.i18n.t('validation.email_required'),
      invalid: () => this.i18n.t('validation.email'),
      sent: (email) => this.i18n.t('changed', { email }),
      limit: () => this.i18n.t('change_limit'),
    },
  });

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
