import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { useRecoveryCodesRegeneration } from '@app/composables/use-recovery-codes-regeneration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './generate.i18n';

/**
 * Replace the recovery codes with a new set. While codes are left,
 * generating cancels every one of them, so the shopper confirms that
 * first; with none left there is nothing to lose and nothing to
 * confirm. The new set is shown on the codes page.
 *
 * A shopper without two-step verification has no codes to replace
 * (allauth answers 404) and goes back to the Security page.
 */
@Component({
  selector: 'app-account2-fa-recovery-codes-generate',
  imports: [UiAlert, UiButton, UiCheckbox],
  host: { 'data-host': '' },
  templateUrl: './generate.html',
})
export class Account2FaRecoveryCodesGenerate {
  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Account/2Fa/RecoveryCodes/Generate', MESSAGES);
    const localePath = useLocalePath();
    const { unused, confirmed, loading, ready, generate } = await useRecoveryCodesRegeneration({
      generated: () => ({ title: t('generated'), color: 'success' }),
    });
    return { t, localePath, unused, confirmed, loading, ready, generate };
  });
}
