import { Component, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AccountPasswordResetConfirmForm } from '@app/components/account/password/reset-confirm-form';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './password-reset-key.i18n';

@Component({
  selector: 'app-storefront-auth-password-reset-key',
  imports: [AccountPasswordResetConfirmForm, AuthPanel],
  host: { 'data-host': '' },
  template: `
    <app-auth-panel
      [title]="i18n.t('title')"
      [lead]="i18n.t('lead')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    >
      <app-account-password-reset-confirm-form />
    </app-auth-panel>
  `,
})
export class StorefrontAuthPasswordResetKey {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/PasswordResetKey', MESSAGES);

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
  }
}
