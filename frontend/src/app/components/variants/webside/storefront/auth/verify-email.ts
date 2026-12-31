import { Component, computed, input, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiPageCard } from '@ui/page-card/page-card';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { AuthEmailTaken } from '@app/components/auth/email-taken';
import { AuthResendCode } from '@app/components/auth/resend-code';
import { AuthStepEnded } from '@app/components/auth/step-ended';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAddedEmail } from '@app/composables/use-added-email';
import useAllAuthAuthentication from '@app/composables/use-all-auth-authentication';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useVerifyEmail } from '@app/composables/use-verify-email';
import { useVerifyEmailChange } from '@app/composables/use-verify-email-change';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './verify-email.i18n';

@Component({
  selector: 'app-webside-storefront-auth-verify-email',
  imports: [
    AuthDailyLimit,
    AuthEmailTaken,
    AuthResendCode,
    AuthStepEnded,
    UiAlert,
    UiBreadcrumb,
    UiButton,
    UiContainer,
    UiForm,
    UiFormField,
    UiIcon,
    UiInput,
    UiPageCard,
    UiPinInput,
    UiSlot,
    WebsidePageWrapper,
  ],
  host: { 'data-host': '' },
  templateUrl: './verify-email.html',
})
export class WebsideStorefrontAuthVerifyEmail {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/VerifyEmail', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly device = useDevice();
  protected readonly allAuthAuthentication = useAllAuthAuthentication();
  private readonly added = useAddedEmail();

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly verifyEmail = useVerifyEmail({
    input: () => this.codeInput(),
    lengthMessage: () => this.i18n.t('validation.code.length'),
    successDescription: () => this.i18n.t('success.description'),
    successIcon: 'i-heroicons-check-circle',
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

  protected readonly description = computed(() => {
    if (!this.verifyEmail.addsAddress) return this.i18n.t('description');
    return this.added()
      ? this.i18n.t('added.description', { email: this.added() })
      : this.i18n.t('added.description_unnamed');
  });

  protected readonly items = computed(() => [
    {
      to: this.localePath('index'),
      label: this.i18n.t('breadcrumb.items.index.label'),
      icon: this.i18n.t('breadcrumb.items.index.icon'),
    },
    this.verifyEmail.addsAddress
      ? {
          to: this.localePath('account-email'),
          label: this.i18n.t('breadcrumb.items.account-email.label'),
          icon: this.i18n.t('breadcrumb.items.account-email.icon'),
        }
      : {
          to: this.localePath(this.authLinks.authLink('account-login')),
          label: this.i18n.t('breadcrumb.items.account-login.label'),
          icon: this.i18n.t('breadcrumb.items.account-login.icon'),
        },
    {
      to: this.localePath(this.authLinks.authLink('account-verify-email')),
      label: this.i18n.t('breadcrumb.items.account-verify-email.label'),
      icon: this.i18n.t('breadcrumb.items.account-verify-email.icon'),
      current: true,
    },
  ]);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
