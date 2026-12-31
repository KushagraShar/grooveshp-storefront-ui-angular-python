import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { ShopTime } from '@app/components/shop-time';
import { useRecoveryCodes } from '@app/composables/use-recovery-codes';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { recoveryCodesRunningLow } from '@app/utils/recovery-codes';
import { MESSAGES } from './recovery-codes.i18n';

/**
 * The shopper's unused recovery codes: how many are left of the set and
 * when it was made, a warning when they run low, each code copied with
 * a click, and the whole set copied, downloaded or printed — or replaced
 * with a new one.
 *
 * The print window is written with `textContent`, never as HTML, so a
 * code cannot inject markup there. A shopper without two-step
 * verification has no codes (allauth answers 404) and goes back to the
 * Security page, where it is set up.
 */
@Component({
  selector: 'app-account2-fa-recovery-codes',
  imports: [ShopTime, TranslatedText, UiAlert, UiButton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './recovery-codes.html',
})
export class Account2FaRecoveryCodes {
  protected readonly recoveryCodesRunningLow = recoveryCodesRunningLow;

  protected readonly state = asyncSetup(async () => {
    const i18n = useStoreI18n('components/Account/2Fa/RecoveryCodes/index', MESSAGES);
    const { t, locale } = i18n;
    const localePath = useLocalePath();
    const { codes, unused, total, createdAt, lastUsedAt, copyAll, copyCode, download, print } = await useRecoveryCodes({
      toasts: {
        copiedAll: () => ({ title: t('copied_all'), color: 'success' }),
        copiedOne: (code) => ({ title: t('copied_one'), description: code, color: 'success' }),
      },
      document: {
        title: () => t('print.title'),
        made: (date) => t('print.made', { date }),
        keepSafe: () => t('keep_safe'),
      },
    });
    const epoch = (seconds: number) => new Date(seconds * 1000).toISOString();
    return {
      i18n,
      t,
      locale,
      localePath,
      codes,
      unused,
      total,
      createdAt,
      lastUsedAt,
      copyAll,
      copyCode,
      download,
      print,
      epoch,
    };
  });
}
