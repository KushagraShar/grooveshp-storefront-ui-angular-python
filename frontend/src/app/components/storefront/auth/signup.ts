import { Component, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AccountSignupForm } from '@app/components/account/signup/form';
import { AccountSignupReferralNote } from '@app/components/account/signup/referral-note';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWelcomeBonus } from '@app/composables/use-welcome-bonus';
import { MESSAGES } from './signup.i18n';

@Component({
  selector: 'app-storefront-auth-signup',
  imports: [AccountSignupForm, AccountSignupReferralNote, AuthPanel],
  host: { 'data-host': '' },
  template: `
    <app-auth-panel
      [title]="i18n.t('title')"
      [lead]="welcomeBonus() ? i18n.t('lead_bonus') : i18n.t('lead')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    >
      <app-account-signup-referral-note />
      <app-account-signup-form />
    </app-auth-panel>
  `,
})
export class StorefrontAuthSignup {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/Signup', MESSAGES);

  // The welcome bonus is promised only where the store gives one.
  protected readonly welcomeBonus = useWelcomeBonus();

  constructor() {
    useSeoMeta({
      title: this.i18n.t('seo_title'),
    });
  }
}
