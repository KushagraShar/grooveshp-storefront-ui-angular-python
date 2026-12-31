import { Component, computed, output } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { usePasskeyLogin } from '@app/composables/use-web-authn-sign-in';
import { MESSAGES } from './login-button.i18n';

@Component({
  selector: 'app-webside-web-authn-login-button',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './login-button.html',
})
export class WebsideWebAuthnLoginButton {
  readonly getWebAuthnRequestOptionsForLogin = output<void>();
  readonly loginUsingWebAuthn = output<void>();

  private readonly i18n = useStoreI18n('components/variants/webside/WebAuthn/LoginButton', MESSAGES);

  protected readonly passkeyLogin = usePasskeyLogin({
    title: () => this.i18n.t('webauthn.error.title'),
    fallback: () => this.i18n.t('webauthn.error.description'),
    onSettled: () => {
      this.getWebAuthnRequestOptionsForLogin.emit();
      this.loginUsingWebAuthn.emit();
    },
  });

  protected readonly submitButtonDisabled = computed(() => {
    return this.passkeyLogin.loading();
  });

  protected readonly submitButtonLabel = computed(() => {
    return !this.passkeyLogin.loading() ? this.i18n.t('webauthn.login') : this.i18n.t('loading');
  });
}
