import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { Account2FaRecoveryCodesGenerate } from '@app/components/account/2fa/recovery-codes/generate';
import { AccountPageHeader } from '@app/components/account/page-header';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-recovery-codes-generate.i18n';

/**
 * Replace the recovery codes with a new set
 * (`Account/2Fa/RecoveryCodes/Generate`).
 */
@Component({
  selector: 'app-storefront-account-two-factor-recovery-codes-generate',
  imports: [Account2FaRecoveryCodesGenerate, AccountPageHeader, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header [title]="i18n.t('title')" [lead]="i18n.t('lead')" />
      <div class="rounded-[1.25rem] bg-default p-5 ring ring-default sm:p-6">
        <app-account2-fa-recovery-codes-generate />
      </div>
    </div>
  `,
})
export class StorefrontAccountTwoFactorRecoveryCodesGenerate {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/TwoFactorRecoveryCodesGenerate', MESSAGES);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
