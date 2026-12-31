import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { ShopTime } from '@app/components/shop-time';
import { useRecoveryCodes } from '@app/composables/use-recovery-codes';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { recoveryCodesRunningLow } from '@app/utils/recovery-codes';
import { MESSAGES } from './recovery-codes.i18n';

@Component({
  selector: 'app-webside-account2-fa-recovery-codes',
  imports: [ShopTime, UiAlert, UiBadge, UiButton, UiCard, UiIcon, UiProgress, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './recovery-codes.html',
})
export class WebsideAccount2FaRecoveryCodes {
  protected readonly recoveryCodesRunningLow = recoveryCodesRunningLow;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/variants/webside/Account/2Fa/RecoveryCodes/index', MESSAGES);
    const localePath = useLocalePath();
    const {
      codes: unused_codes,
      unused: unused_code_count,
      total: total_code_count,
      createdAt: created_at,
      lastUsedAt: last_used_at,
      copyAll: copyAllCodes,
      copyCode,
      download: downloadCodes,
      print: printCodes,
    } = await useRecoveryCodes({
      toasts: {
        copiedAll: () => ({
          title: t('toast.copy_all.title'),
          description: t('toast.copy_all.description'),
          color: 'success',
          icon: 'i-heroicons-clipboard-document-check',
        }),
        copiedOne: (code) => ({
          title: t('toast.copy_single.title'),
          description: code,
          color: 'success',
          icon: 'i-heroicons-clipboard-document-check',
        }),
        downloaded: () => ({
          title: t('toast.download.title'),
          color: 'success',
          icon: 'i-heroicons-arrow-down-tray',
        }),
      },
      document: {
        title: () => t('print.title'),
        made: (date) => `${t('print.generated')}: ${date}`,
        keepSafe: () => t('print.keep_safe'),
      },
    });
    const usedCount = computed(() => total_code_count() - unused_code_count());
    const usagePercentage = computed(() => (unused_code_count() / total_code_count()) * 100 || 0);
    const statusColor = computed(() => {
      if (unused_code_count() <= 2) return 'error';
      if (unused_code_count() <= 5) return 'warning';
      return 'success';
    });
    const createdDateMs = computed(() => (created_at() ? created_at()! * 1000 : null));
    const lastUsedDateMs = computed(() => (last_used_at() ? last_used_at()! * 1000 : null));
    return {
      t,
      locale,
      localePath,
      unused_codes,
      unused_code_count,
      total_code_count,
      copyAllCodes,
      copyCode,
      downloadCodes,
      printCodes,
      usedCount,
      usagePercentage,
      statusColor,
      createdDateMs,
      lastUsedDateMs,
    };
  });
}
