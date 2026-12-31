import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { WebsideAccount2FaReauthenticateFlow } from '@app/components/variants/webside/account/2fa/reauthenticate-flow';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useEmailCodeReauthentication } from '@app/composables/use-email-code-reauthentication';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate-by-code.i18n';

@Component({
  selector: 'app-webside-storefront-auth-reauthenticate-by-code',
  imports: [UiAlert, UiAttrs, UiButton, UiCard, UiIcon, UiSlot, WebsideAccount2FaReauthenticateFlow],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate-by-code.html',
})
export class WebsideStorefrontAuthReauthenticateByCode {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly Flows = Flows;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/ReauthenticateByCode', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const { maskedAddress, sending, requestCode } = scope(() => useEmailCodeReauthentication());
    function onSubmit() {
      return requestCode(() => ({
        title: t('sent'),
        color: 'success',
        icon: 'i-heroicons-check-circle',
      }));
    }
    return { t, maskedAddress, sending, onSubmit };
  });
}
