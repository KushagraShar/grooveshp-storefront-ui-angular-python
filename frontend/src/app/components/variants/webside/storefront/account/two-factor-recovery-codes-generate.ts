import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccount2FaRecoveryCodesGenerate } from '@app/components/variants/webside/account/2fa/recovery-codes/generate';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-recovery-codes-generate.i18n';

@Component({
  selector: 'app-webside-storefront-account-two-factor-recovery-codes-generate',
  imports: [
    WebsideAccount2FaRecoveryCodesGenerate,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAuthSettingsNavigation,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  template: `
    <app-webside-account-area-page-wrapper [rootClass]="cx('md:p-0!', rootClass())" [rootAttrs]="rootAttrs()">
      <app-webside-page-title [text]="i18n.t('title')" rootClass="sr-only" />
      <app-webside-account2-fa-recovery-codes-generate>
        <aside class="md:sticky md:top-16">
          <app-webside-account-auth-settings-navigation />
        </aside>
      </app-webside-account2-fa-recovery-codes-generate>
    </app-webside-account-area-page-wrapper>
  `,
})
export class WebsideStorefrontAccountTwoFactorRecoveryCodesGenerate {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n(
    'components/variants/webside/Storefront/Account/TwoFactorRecoveryCodesGenerate',
    MESSAGES,
  );

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
