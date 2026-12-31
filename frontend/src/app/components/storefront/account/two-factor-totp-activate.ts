import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { Account2FaTotpActivateForm } from '@app/components/account/2fa/totp/activate-form';
import { AccountPageHeader } from '@app/components/account/page-header';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-totp-activate.i18n';

@Component({
  selector: 'app-storefront-account-two-factor-totp-activate',
  imports: [Account2FaTotpActivateForm, AccountPageHeader, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header [title]="i18n.t('title')" />
      <app-account2-fa-totp-activate-form />
    </div>
  `,
})
export class StorefrontAccountTwoFactorTotpActivate {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/TwoFactorTotpActivate', MESSAGES);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
