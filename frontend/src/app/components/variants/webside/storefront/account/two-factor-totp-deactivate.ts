import { Component, input, output, signal } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTotpDeactivation } from '@app/composables/use-totp-deactivation';
import { MESSAGES } from './two-factor-totp-deactivate.i18n';

@Component({
  selector: 'app-webside-storefront-account-two-factor-totp-deactivate',
  imports: [
    UiAlert,
    UiButton,
    UiCard,
    UiCheckbox,
    UiIcon,
    UiSlot,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAuthSettingsNavigation,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './two-factor-totp-deactivate.html',
})
export class WebsideStorefrontAccountTwoFactorTotpDeactivate {
  readonly deactivateTotp = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Account/TwoFactorTotpDeactivate', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const localePath = useLocalePath();
    const showConfirmation = signal(false);
    const { loading, deactivate } = await useTotpDeactivation({
      messages: {
        deactivated: () => ({
          title: t('success.title'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-heroicons-shield-check',
        }),
      },
      onDeactivated: () => this.deactivateTotp.emit(),
    });
    async function onConfirm() {
      await deactivate();
    }
    function onCancel() {
      navigateTo(localePath('account-security'));
    }
    return { t, showConfirmation, loading, onConfirm, onCancel };
  });
}
