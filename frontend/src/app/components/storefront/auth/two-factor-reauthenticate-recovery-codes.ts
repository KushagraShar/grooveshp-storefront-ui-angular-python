import { Component, computed, input, signal, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { AuthChangeEvent } from '@shared/constants/index';
import { Account2FaReauthenticateFlow } from '@app/components/account/2fa/reauthenticate-flow';
import { AuthPanel } from '@app/components/auth/panel';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useCodeEntry } from '@app/composables/use-code-entry';
import { useCodeReauthentication } from '@app/composables/use-code-reauthentication';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-reauthenticate-recovery-codes.i18n';

@Component({
  selector: 'app-storefront-auth-two-factor-reauthenticate-recovery-codes',
  imports: [Account2FaReauthenticateFlow, AuthPanel, UiButton, UiFormField, UiInput],
  host: { 'data-host': '' },
  templateUrl: './two-factor-reauthenticate-recovery-codes.html',
})
export class StorefrontAuthTwoFactorReauthenticateRecoveryCodes {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly codeInput = viewChild<UiInput>('codeInputRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const recoveryCode = signal('');
    scope(() => useKeepTypedBeforeHydration(reactiveState({ code: recoveryCode })));
    // Recovery codes are 8 digits (allauth MFA_RECOVERY_CODE_DIGITS default).
    // The field has no `maxlength`: a pasted code's spaces would push digits off it.
    const typed = computed(() => recoveryCode().replace(/\s/g, ''));
    const { submitting, submit: onSubmit } = scope(() =>
      useCodeEntry({
        input: () => this.codeInput(),
        value: () => typed(),
        clear: () => {
          recoveryCode.set('');
        },
        length: 8,
        send: useCodeReauthentication(() => ({
          title: t('success'),
          color: 'success',
          icon: 'i-lucide-circle-check',
        })),
        sendWhenFilled: false,
        mailed: false,
      }),
    );
    return { t, recoveryCode, typed, submitting, onSubmit };
  });
}
