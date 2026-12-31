import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccount2FaTotpActivateForm } from '@app/components/variants/webside/account/2fa/totp/activate-form';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-totp-activate.i18n';

@Component({
  selector: 'app-webside-storefront-account-two-factor-totp-activate',
  imports: [
    WebsideAccount2FaTotpActivateForm,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAuthSettingsNavigation,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './two-factor-totp-activate.html',
})
export class WebsideStorefrontAccountTwoFactorTotpActivate {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n(
    'components/variants/webside/Storefront/Account/TwoFactorTotpActivate',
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
