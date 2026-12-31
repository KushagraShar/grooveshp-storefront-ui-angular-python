import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiPageCard } from '@ui/page-card/page-card';
import { UiProgress } from '@ui/progress/progress';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useAccountPrivacy } from '@app/composables/use-account-privacy';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './privacy.i18n';

@Component({
  selector: 'app-webside-storefront-account-privacy',
  imports: [
    UiAlert,
    UiBadge,
    UiButton,
    UiFormField,
    UiInput,
    UiModal,
    UiPageCard,
    UiProgress,
    UiSlot,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAuthSettingsNavigation,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './privacy.html',
})
export class WebsideStorefrontAccountPrivacy {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Account/Privacy', MESSAGES);
  protected readonly shopDate = useShopDate();

  protected readonly accountPrivacy = useAccountPrivacy({
    toasts: {
      exportRequested: () => ({
        title: this.i18n.t('export.requested_title'),
        description: this.i18n.t('export.requested_description'),
        color: 'info',
        icon: 'i-heroicons-envelope',
      }),
      deletionScheduled: () => ({
        title: this.i18n.t('delete.scheduled_title'),
        description: this.i18n.t('delete.scheduled_description'),
        color: 'success',
        icon: 'i-heroicons-check-circle',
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
      case 'processing':
      case 'pending':
        return 'info';
      case 'expired':
        return 'warning';
      case 'failed':
        return 'error';
      default:
        return 'neutral';
    }
  });

  protected readonly statusIcon = computed(() => {
    switch (this.accountPrivacy.latest()?.status) {
      case 'ready':
        return 'i-heroicons-check-circle';
      case 'processing':
      case 'pending':
        return 'i-heroicons-arrow-path';
      case 'expired':
        return 'i-heroicons-clock';
      case 'failed':
        return 'i-heroicons-exclamation-triangle';
      default:
        return 'i-heroicons-information-circle';
    }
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
