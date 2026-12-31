import { Component, output } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { usePasskeyLogin } from '@app/composables/use-web-authn-sign-in';
import { MESSAGES } from './login-button.i18n';

@Component({
  selector: 'app-web-authn-login-button',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './login-button.html',
})
export class WebAuthnLoginButton {
  readonly getWebAuthnRequestOptionsForLogin = output<void>();
  readonly loginUsingWebAuthn = output<void>();

  protected readonly i18n = useStoreI18n('components/WebAuthn/LoginButton', MESSAGES);

  protected readonly passkeyLogin = usePasskeyLogin({
    title: () => this.i18n.t('webauthn.error.title'),
    fallback: () => this.i18n.t('webauthn.error.description'),
    onSettled: () => {
      this.getWebAuthnRequestOptionsForLogin.emit();
      this.loginUsingWebAuthn.emit();
    },
  });
}
