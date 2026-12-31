import { Component, input, viewChild } from '@angular/core';
import { useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AccountDemoAccountCard } from '@app/components/account/demo-account-card';
import { AccountLoginForm } from '@app/components/account/login/form';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './login.i18n';

@Component({
  selector: 'app-storefront-auth-login',
  imports: [AccountDemoAccountCard, AccountLoginForm, AuthPanel],
  host: { 'data-host': '' },
  template: `
    <app-auth-panel
      [title]="i18n.t('title')"
      [lead]="i18n.t('lead')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    >
      <app-account-demo-account-card [loading]="form()?.isSubmitting()" (login)="signIn($event)" />
      <app-account-login-form #formRef />
    </app-auth-panel>
  `,
})
export class StorefrontAuthLogin {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly form = viewChild<AccountLoginForm>('formRef');
  protected readonly i18n = useStoreI18n('components/Storefront/Auth/Login', MESSAGES);

  constructor() {
    useSeoMeta({
      title: this.i18n.t('seo_title'),
    });
  }

  /**
   * The form owns the login. The demo strip hands it credentials rather
   * than signing in itself, so there is one path through the pending
   * two-factor flow, the cart refresh and the `next` bookkeeping.
   */
  protected signIn({ email, password }: { email: string; password: string }) {
    return this.form()?.performLogin(email, password);
  }
}
