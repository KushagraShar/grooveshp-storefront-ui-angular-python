import { Component, computed, output, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { trustedHtml } from '@core/trusted-html';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTotpActivation } from '@app/composables/use-totp-activation';
import { MESSAGES } from './activate-form.i18n';

@Component({
  selector: 'app-account2-fa-totp-activate-form',
  imports: [UiAlert, UiButton, UiPinInput, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './activate-form.html',
})
export class Account2FaTotpActivateForm {
  readonly activateTotp = output<void>();

  protected readonly trustedHtml = trustedHtml;

  protected readonly mounted = useMounted();

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Account/2Fa/Totp/ActivateForm', MESSAGES);
    const localePath = useLocalePath();
    const {
      status,
      isSupported,
      totpSecret,
      totpSvg,
      code,
      loading,
      isCodeComplete,
      copySecret: onSecretClick,
      activate,
    } = await useTotpActivation({
      input: () => this.codeInput(),
      messages: {
        copied: () => t('copied'),
        activated: () => ({ title: t('success.title'), description: t('success.totp_activated'), color: 'success' }),
      },
      onActivated: () => this.activateTotp.emit(),
    });
    // Four characters a group reads and compares against the app far more
    // easily than sixteen in a row; the copy button still copies the raw key.
    const groupedSecret = computed(() => totpSecret().replace(/(.{4})(?=.)/g, '$1 '));
    return {
      t,
      localePath,
      status,
      isSupported,
      totpSecret,
      totpSvg,
      code,
      loading,
      isCodeComplete,
      onSecretClick,
      activate,
      groupedSecret,
    };
  });
}
