import { Component, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AccountSignupCreatePasskeyForm } from '@app/components/account/signup/create-passkey-form';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './signup-passkey-create.i18n';

@Component({
  selector: 'app-storefront-auth-signup-passkey-create',
  imports: [AccountSignupCreatePasskeyForm, AuthPanel],
  host: { 'data-host': '' },
  template: `
    <app-auth-panel
      icon="i-lucide-key-round"
      [title]="i18n.t('title')"
      [lead]="i18n.t('lead')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    >
      <app-account-signup-create-passkey-form />
    </app-auth-panel>
  `,
})
export class StorefrontAuthSignupPasskeyCreate {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/SignupPasskeyCreate', MESSAGES);

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
  }
}
