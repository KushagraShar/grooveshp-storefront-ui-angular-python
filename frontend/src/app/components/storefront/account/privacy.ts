import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiProgress } from '@ui/progress/progress';
import type { AccountSummary } from '@shared/types/account-summary';
import { AccountPageHeader } from '@app/components/account/page-header';
import { ShopTime } from '@app/components/shop-time';
import { useAccountPrivacy } from '@app/composables/use-account-privacy';
import { useLazyApi } from '@app/composables/use-api';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './privacy.i18n';

@Component({
  selector: 'app-storefront-account-privacy',
  imports: [
    AccountPageHeader,
    ShopTime,
    UiAlert,
    UiAttrs,
    UiBadge,
    UiButton,
    UiFormField,
    UiIcon,
    UiInput,
    UiModal,
    UiProgress,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './privacy.html',
})
export class StorefrontAccountPrivacy {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/Privacy', MESSAGES);

  protected readonly accountPrivacy = useAccountPrivacy({
    toasts: {
      exportRequested: () => ({
        title: this.i18n.t('export.requested_title'),
        description: this.i18n.t('export.requested_description'),
        color: 'info',
        icon: 'i-lucide-mail',
      }),
      deletionScheduled: () => ({
        title: this.i18n.t('delete.scheduled_title'),
        description: this.i18n.t('delete.scheduled_description'),
        color: 'success',
        icon: 'i-lucide-circle-check',
      }),
    },
    titles: {
      exportFailed: () => this.i18n.t('export.error_title'),
      downloadFailed: () => this.i18n.t('export.download_error_title'),
      downloadExpired: () => this.i18n.t('export.download_expired'),
      deleteFailed: () => this.i18n.t('delete.error_title'),
    },
  });

  protected readonly statusColor = computed(() => {
    switch (this.accountPrivacy.latest()?.status) {
      case 'ready':
        return 'success';
      case 'expired':
        return 'warning';
      case 'failed':
        return 'error';
      default:
        return 'neutral';
    }
  });

  // The same key and options as the account shell, so the two share one request.
  private readonly lazyApi = useLazyApi<AccountSummary>('/api/user/account/summary', {
    key: 'account-summary',
    method: 'GET',
  });

  // What deleting the account forfeits: only the parts the shopper has.
  private readonly lostPoints = computed(() => this.lazyApi.data()?.loyalty?.pointsBalance || 0);

  private readonly lostBalance = computed(() => this.lazyApi.data()?.giftCardBalance || 0);

  protected readonly forfeitTitle = computed(() => {
    const points = this.lostPoints() > 0;
    const balance = this.lostBalance() > 0;
    if (!points && !balance) return '';
    const params = { points: this.i18n.n(this.lostPoints()), balance: this.i18n.n(this.lostBalance(), 'currency') };
    // The points are the plural's count: "1 πόντο" / "2 πόντους".
    return this.i18n.t(
      points && balance ? 'delete.lost_both' : points ? 'delete.lost_points' : 'delete.lost_balance',
      params,
      this.lostPoints(),
    );
  });

  protected readonly fileSizeLabel = computed(() => {
    const bytes = this.accountPrivacy.latest()?.fileSize;
    if (!bytes) return '';
    const kb = bytes / 1024;
    return kb < 1024
      ? `${this.i18n.n(kb, { maximumFractionDigits: 1 })} KB`
      : `${this.i18n.n(kb / 1024, { maximumFractionDigits: 2 })} MB`;
  });

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
