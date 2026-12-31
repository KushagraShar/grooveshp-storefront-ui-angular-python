import { Component, input, signal, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { AuthResendCode } from '@app/components/auth/resend-code';
import { WebsideAccount2FaReauthenticateFlow } from '@app/components/variants/webside/account/2fa/reauthenticate-flow';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useCodeEntry } from '@app/composables/use-code-entry';
import { useEmailCodeReauthentication } from '@app/composables/use-email-code-reauthentication';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate-by-code-confirm.i18n';

@Component({
  selector: 'app-webside-storefront-auth-reauthenticate-by-code-confirm',
  imports: [
    AuthDailyLimit,
    AuthResendCode,
    UiAlert,
    UiAttrs,
    UiButton,
    UiCard,
    UiFormField,
    UiIcon,
    UiPinInput,
    UiSlot,
    WebsideAccount2FaReauthenticateFlow,
  ],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate-by-code-confirm.html',
})
export class WebsideStorefrontAuthReauthenticateByCodeConfirm {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly Flows = Flows;

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/ReauthenticateByCodeConfirm', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const { maskedAddress, limit, confirm, resend } = scope(() => useEmailCodeReauthentication());
    const code = signal<string[]>([]);
    scope(() => useKeepTypedBeforeHydration(reactiveState({ code })));
    const {
      submitting,
      hasError,
      submit: onSubmit,
    } = scope(() =>
      useCodeEntry({
        input: () => this.codeInput(),
        value: () => code().join(''),
        clear: () => {
          code.set([]);
        },
        length: 6,
        send: (value) =>
          confirm(
            value,
            () => ({ title: t('success'), color: 'success', icon: 'i-heroicons-check-circle' }),
            () => ({ title: t('start_over'), color: 'warning' }),
          ),
        sendWhenFilled: true,
        mailed: true,
      }),
    );
    return { t, maskedAddress, limit, resend, code, submitting, hasError, onSubmit };
  });
}
