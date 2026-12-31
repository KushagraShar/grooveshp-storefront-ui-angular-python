import { Component, input, signal, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { AuthChangeEvent } from '@shared/constants/index';
import { Account2FaReauthenticateFlow } from '@app/components/account/2fa/reauthenticate-flow';
import { AuthPanel } from '@app/components/auth/panel';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useCodeEntry } from '@app/composables/use-code-entry';
import { useCodeReauthentication } from '@app/composables/use-code-reauthentication';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-reauthenticate-totp.i18n';

@Component({
  selector: 'app-storefront-auth-two-factor-reauthenticate-totp',
  imports: [Account2FaReauthenticateFlow, AuthPanel, UiButton, UiPinInput],
  host: { 'data-host': '' },
  templateUrl: './two-factor-reauthenticate-totp.html',
})
export class StorefrontAuthTwoFactorReauthenticateTotp {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorReauthenticateTotp', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const code = signal<string[]>([]);
    scope(() => useKeepTypedBeforeHydration(reactiveState({ code })));
    const { submitting, submit: onSubmit } = scope(() =>
      useCodeEntry({
        input: () => this.codeInput(),
        value: () => code().join(''),
        clear: () => {
          code.set([]);
        },
        length: 6,
        send: useCodeReauthentication(() => ({
          title: t('success'),
          color: 'success',
          icon: 'i-lucide-circle-check',
        })),
        sendWhenFilled: true,
        mailed: false,
      }),
    );
    return { t, code, submitting, onSubmit };
  });
}
