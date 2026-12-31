import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiSwitch } from '@ui/switch/switch';
import { useAddWebAuthnKey } from '@app/composables/use-add-web-authn-key';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './add-form.i18n';

/**
 * Add a passkey or a security key: allauth's creation options go to the
 * browser, the credential comes back under the name given. A key made to
 * sign in on its own (a passkey, allauth's `passwordless`) is offered
 * only where the store lets passkeys sign in.
 *
 * When the key is the account's first second factor allauth also makes
 * recovery codes, and the shopper is sent to see them; otherwise back to
 * the passkeys on the Security page. A failure says which it was in the
 * shopper's language — allauth's refusals by their codes, the browser's
 * by the two it names (cancelled or timed out; a key already here) —
 * never the browser's English message.
 */
@Component({
  selector: 'app-account2-fa-web-authn-add-form',
  imports: [UiButton, UiForm, UiFormField, UiInput, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './add-form.html',
})
export class Account2FaWebAuthnAddForm {
  protected readonly i18n = useStoreI18n('components/Account/2Fa/WebAuthn/AddForm', MESSAGES);

  protected readonly localePath = useLocalePath();

  protected readonly addWebAuthnKey = useAddWebAuthnKey({
    listRoute: { name: 'account-security', hash: '#passkeys' },
    added: () => ({ title: this.i18n.t('added'), color: 'success' }),
    failed: (failure) => this.i18n.t(`failed.${failure}`),
  });

  protected readonly state = reactiveState({ name: '', passwordless: false });

  protected readonly onSubmit = async (event: FormSubmitEvent<typeof this.state>) => {
    await this.addWebAuthnKey.add(event.data);
  };

  constructor() {
    useKeepTypedBeforeHydration(this.state);
  }
}
