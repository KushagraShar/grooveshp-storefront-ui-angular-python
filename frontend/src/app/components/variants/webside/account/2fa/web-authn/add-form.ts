import { Component, computed, output } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { useAddWebAuthnKey } from '@app/composables/use-add-web-authn-key';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { DynamicFormSchema } from '@app/types/form';
import { MESSAGES } from './add-form.i18n';

@Component({
  selector: 'app-webside-account2-fa-web-authn-add-form',
  imports: [DynamicForm, UiAlert, UiCard, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './add-form.html',
})
export class WebsideAccount2FaWebAuthnAddForm {
  readonly getWebAuthnCreateOptions = output<void>();
  readonly addWebAuthnCredential = output<void>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/2Fa/WebAuthn/AddForm', MESSAGES);

  protected readonly addWebAuthnKey = useAddWebAuthnKey({
    listRoute: 'account-2fa-webauthn',
    added: () => ({ title: this.i18n.t('success.title'), color: 'success' }),
    failed: (failure) => this.i18n.t(`failed.${failure}`),
  });

  protected readonly formSchema = computed(
    () =>
      ({
        fields: [
          {
            label: this.i18n.t('name'),
            name: 'name',
            as: 'input',
            rules: this.addWebAuthnKey.schema.shape.name,
            ui: {
              root: 'w-full',
            },
            autocomplete: 'name',
            readonly: false,
            required: true,
            placeholder: this.i18n.t('name_placeholder'),
            type: 'text',
            condition: () => true,
            disabledCondition: () => false,
          },
          {
            label: this.i18n.t('passwordless'),
            name: 'passwordless',
            as: 'checkbox',
            rules: this.addWebAuthnKey.schema.shape.passwordless,
            autocomplete: 'passwordless',
            readonly: false,
            required: false,
            placeholder: this.i18n.t('passwordless'),
            type: 'checkbox',
            initialValue: false,
            condition: () => this.addWebAuthnKey.passkeyLogin(),
            disabledCondition: () => false,
          },
        ],
      }) as const satisfies DynamicFormSchema,
  );

  protected async onSubmit(values: { name: string; passwordless: boolean }) {
    if (!(await this.addWebAuthnKey.add(values))) return;
    this.getWebAuthnCreateOptions.emit();
    this.addWebAuthnCredential.emit();
  }
}
