import { Component, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { useRecoveryCodesRegeneration } from '@app/composables/use-recovery-codes-regeneration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './generate.i18n';

@Component({
  selector: 'app-webside-account2-fa-recovery-codes-generate',
  imports: [UiAlert, UiButton, UiCard, UiCheckbox, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './generate.html',
})
export class WebsideAccount2FaRecoveryCodesGenerate {
  readonly generateRecoveryCodes = output<void>();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Account/2Fa/RecoveryCodes/Generate', MESSAGES);
    const localePath = useLocalePath();
    const {
      unused: unusedCodeCount,
      hasCodes,
      loading,
      confirmed,
      ready,
      generate,
    } = await useRecoveryCodesRegeneration({
      generated: () => ({
        title: t('toast.success.title'),
        description: t('toast.success.description'),
        color: 'success',
        icon: 'i-heroicons-check-circle',
      }),
    });
    const onSubmit = async () => {
      if (await generate()) this.generateRecoveryCodes.emit();
    };
    function onCancel() {
      navigateTo(localePath('account-2fa-recovery-codes'));
    }
    return { t, unusedCodeCount, hasCodes, loading, confirmed, ready, onSubmit, onCancel };
  });
}
