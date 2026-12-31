import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { Account2FaWebAuthnAddForm } from '@app/components/account/2fa/web-authn/add-form';
import { AccountPageHeader } from '@app/components/account/page-header';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-webauthn-add.i18n';

/**
 * Add a passkey or security key: the browser asks for the face,
 * fingerprint, device PIN or the key itself (`Account/2Fa/WebAuthn/AddForm`).
 */
@Component({
  selector: 'app-storefront-account-two-factor-webauthn-add',
  imports: [Account2FaWebAuthnAddForm, AccountPageHeader, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header [title]="i18n.t('title')" [lead]="i18n.t('lead')" />
      <div class="rounded-[1.25rem] bg-default p-5 ring ring-default sm:p-6">
        <app-account2-fa-web-authn-add-form />
      </div>
    </div>
  `,
})
export class StorefrontAccountTwoFactorWebauthnAdd {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/TwoFactorWebauthnAdd', MESSAGES);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
