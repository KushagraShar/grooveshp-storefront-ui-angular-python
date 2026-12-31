import { Component, input, signal } from '@angular/core';
import { useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AccountLoginCodeConfirmForm } from '@app/components/account/login/code/confirm-form';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './login-code-confirm.i18n';

@Component({
  selector: 'app-storefront-auth-login-code-confirm',
  imports: [AccountLoginCodeConfirmForm, AuthPanel],
  host: { 'data-host': '' },
  template: `
    <!-- 5 minutes: Django's ACCOUNT_LOGIN_BY_CODE_TIMEOUT is 300 s. -->
    <app-auth-panel
      [title]="i18n.t('title')"
      [lead]="limited() ? undefined : i18n.t('lead')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    >
      <app-account-login-code-confirm-form (limited)="limited.set(true)" />
    </app-auth-panel>
  `,
})
export class StorefrontAuthLoginCodeConfirm {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/LoginCodeConfirm', MESSAGES);
  protected readonly limited = signal(false);

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
  }
}
