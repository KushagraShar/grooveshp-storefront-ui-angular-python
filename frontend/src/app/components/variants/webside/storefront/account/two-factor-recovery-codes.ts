import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccount2FaRecoveryCodes } from '@app/components/variants/webside/account/2fa/recovery-codes/recovery-codes';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-recovery-codes.i18n';

@Component({
  selector: 'app-webside-storefront-account-two-factor-recovery-codes',
  imports: [
    WebsideAccount2FaRecoveryCodes,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAuthSettingsNavigation,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  template: `
    <app-webside-account-area-page-wrapper [rootClass]="cx('md:p-0!', rootClass())" [rootAttrs]="rootAttrs()">
      <app-webside-page-title [text]="i18n.t('title')" rootClass="sr-only" />
      <app-webside-account2-fa-recovery-codes>
        <aside class="md:sticky md:top-16">
          <app-webside-account-auth-settings-navigation />
        </aside>
      </app-webside-account2-fa-recovery-codes>
    </app-webside-account-area-page-wrapper>
  `,
})
export class WebsideStorefrontAccountTwoFactorRecoveryCodes {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n(
    'components/variants/webside/Storefront/Account/TwoFactorRecoveryCodes',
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
