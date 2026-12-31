import { Component, computed, input, output } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { WebsideAccount2FaReauthenticateFlow } from '@app/components/variants/webside/account/2fa/reauthenticate-flow';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebAuthnChallenge } from '@app/composables/use-web-authn-sign-in';
import { MESSAGES } from './two-factor-reauthenticate-webauthn.i18n';

@Component({
  selector: 'app-webside-storefront-auth-two-factor-reauthenticate-webauthn',
  imports: [UiAlert, UiAttrs, UiButton, UiCard, UiIcon, UiSlot, WebsideAccount2FaReauthenticateFlow],
  host: { 'data-host': '' },
  templateUrl: './two-factor-reauthenticate-webauthn.html',
})
export class WebsideStorefrontAuthTwoFactorReauthenticateWebauthn {
  readonly getWebAuthnRequestOptionsForReauthentication = output<void>();
  readonly reauthenticateUsingWebAuthn = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly Flows = Flows;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/TwoFactorReauthenticateWebauthn', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const {
      loading,
      failed,
      submit: onSubmit,
    } = scope(() =>
      useWebAuthnChallenge('reauthenticate', {
        success: () => ({
          title: t('success.title'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-heroicons-check-circle',
        }),
        onDone: () => {
          this.getWebAuthnRequestOptionsForReauthentication.emit();
          this.reauthenticateUsingWebAuthn.emit();
        },
      }),
    );
    const error = computed(() => (failed() ? t('error.failed') : null));
    return { t, loading, onSubmit, error };
  });
}
