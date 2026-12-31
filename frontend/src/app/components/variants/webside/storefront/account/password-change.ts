import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsideAccountPasswordChangeForm } from '@app/components/variants/webside/account/password/change-form';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useAuthStore } from '@app/stores/auth';
import { MESSAGES } from './password-change.i18n';

@Component({
  selector: 'app-webside-storefront-account-password-change',
  imports: [
    WebsideAccountAreaPageWrapper,
    WebsideAccountAuthSettingsNavigation,
    WebsideAccountPasswordChangeForm,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './password-change.html',
})
export class WebsideStorefrontAccountPasswordChange {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Account/PasswordChange', MESSAGES);
  protected readonly authStore = useAuthStore();

  constructor() {
    // This page's title is CONDITIONAL — change it, or set one for the
    // first time — so it has no flat `title` key and the sweep that gave
    // every other account route its document title skipped it.
    useHead({
      title: () => (this.authStore.hasCurrentPassword() ? this.i18n.t('change.title') : this.i18n.t('set.title')),
    });
  }
}
