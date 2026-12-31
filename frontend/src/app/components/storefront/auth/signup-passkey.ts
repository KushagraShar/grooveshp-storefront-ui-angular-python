import { Component, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { AccountSignupPasskeyForm } from '@app/components/account/signup/passkey-form';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './signup-passkey.i18n';

@Component({
  selector: 'app-storefront-auth-signup-passkey',
  imports: [AccountSignupPasskeyForm, AuthPanel, UiIcon],
  host: { 'data-host': '' },
  template: `
    <app-auth-panel
      [title]="i18n.t('title')"
      [lead]="i18n.t('lead')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    >
      <div class="flex items-center gap-3 rounded-[1.125rem] border border-default bg-default p-4">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-[0.75rem] bg-elevated">
          <ui-icon [name]="'i-lucide-shield-check'" rootClass="size-5 text-highlighted" />
        </span>
        <p class="text-sm text-muted">{{ i18n.t('works_everywhere') }}</p>
      </div>
      <app-account-signup-passkey-form />
    </app-auth-panel>
  `,
})
export class StorefrontAuthSignupPasskey {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/SignupPasskey', MESSAGES);

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
  }
}
