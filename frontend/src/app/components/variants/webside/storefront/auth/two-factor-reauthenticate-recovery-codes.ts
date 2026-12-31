import { Component, computed, input, signal, viewChild } from '@angular/core';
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
import { UiInput } from '@ui/input/input';
import { useToast } from '@ui/toast/use-toast';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { WebsideAccount2FaReauthenticateFlow } from '@app/components/variants/webside/account/2fa/reauthenticate-flow';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useCodeEntry } from '@app/composables/use-code-entry';
import { useCodeReauthentication } from '@app/composables/use-code-reauthentication';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-reauthenticate-recovery-codes.i18n';

@Component({
  selector: 'app-webside-storefront-auth-two-factor-reauthenticate-recovery-codes',
  imports: [
    UiAlert,
    UiAttrs,
    UiButton,
    UiCard,
    UiFormField,
    UiIcon,
    UiInput,
    UiSlot,
    WebsideAccount2FaReauthenticateFlow,
  ],
  host: { 'data-host': '' },
  templateUrl: './two-factor-reauthenticate-recovery-codes.html',
})
export class WebsideStorefrontAuthTwoFactorReauthenticateRecoveryCodes {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly Flows = Flows;

  private readonly codeInput = viewChild<UiInput>('codeInputRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n(
      'components/variants/webside/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes',
      MESSAGES,
    );
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const toast = scope(() => useToast());
    const recoveryCode = signal('');
    scope(() => useKeepTypedBeforeHydration(reactiveState({ recoveryCode })));
    const typed = computed(() => recoveryCode().replace(/\s/g, ''));
    const { submit } = scope(() =>
      useCodeEntry({
        input: () => this.codeInput(),
        value: () => typed(),
        clear: () => {
          recoveryCode.set('');
        },
        length: 8,
        send: useCodeReauthentication(() => ({
          title: t('success.title'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-heroicons-check-circle',
        })),
        sendWhenFilled: false,
        mailed: false,
      }),
    );
    async function onSubmit() {
      if (typed().length !== 8) {
        toast.add({
          title: t('error.invalid_code'),
          color: 'error',
          icon: 'i-heroicons-exclamation-circle',
        });
        return;
      }

      await submit();
    }
    return { t, recoveryCode, onSubmit };
  });
}
