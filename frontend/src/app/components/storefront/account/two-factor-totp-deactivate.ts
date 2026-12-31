import { Component, computed, input, output, signal } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { AccountPageHeader } from '@app/components/account/page-header';
import { AccountSection } from '@app/components/account/section';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTotpDeactivation } from '@app/composables/use-totp-deactivation';
import { MESSAGES } from './two-factor-totp-deactivate.i18n';

@Component({
  selector: 'app-storefront-account-two-factor-totp-deactivate',
  imports: [AccountPageHeader, AccountSection, UiAttrs, UiButton, UiCheckbox, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './two-factor-totp-deactivate.html',
})
export class StorefrontAccountTwoFactorTotpDeactivate {
  readonly deactivateTotp = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/Account/TwoFactorTotpDeactivate', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const localePath = useLocalePath();
    const showConfirmation = signal(false);
    const consequences = computed(() => [t('info.consequence1'), t('info.consequence2'), t('info.consequence3')]);
    const { loading, deactivate } = await useTotpDeactivation({
      messages: {
        deactivated: () => ({
          title: t('success.title'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-lucide-shield-check',
        }),
      },
      onDeactivated: () => this.deactivateTotp.emit(),
    });
    async function onConfirm() {
      await deactivate();
    }
    return { t, localePath, showConfirmation, consequences, loading, onConfirm };
  });
}
