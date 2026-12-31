import { Component, output, viewChild } from '@angular/core';
import { useId } from '@core/id';
import { asyncSetup } from '@core/lifecycle';
import { trustedHtml } from '@core/trusted-html';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiInput } from '@ui/input/input';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTotpActivation } from '@app/composables/use-totp-activation';
import { MESSAGES } from './activate-form.i18n';

@Component({
  selector: 'app-webside-account2-fa-totp-activate-form',
  imports: [UiAlert, UiButton, UiCard, UiInput, UiPinInput, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './activate-form.html',
})
export class WebsideAccount2FaTotpActivateForm {
  readonly activateTotp = output<void>();

  protected readonly trustedHtml = trustedHtml;

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Account/2Fa/Totp/ActivateForm', MESSAGES);
    // Ties the secret's label to its field.
    const secretId = useId();
    const {
      status,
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
    return { t, secretId, status, totpSecret, totpSvg, code, loading, isCodeComplete, onSecretClick, activate };
  });
}
