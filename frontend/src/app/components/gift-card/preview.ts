import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { TenantLogo } from '@app/components/tenant/logo';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './preview.i18n';

/**
 * The gift card as the recipient will see it: the store's wordmark on
 * the ink surface, who it is for and from, the amount, the message.
 * It redraws as the buyer fills the form, so the amount and the words
 * are never a surprise at the payment step.
 */
@Component({
  selector: 'app-gift-card-preview',
  imports: [TenantLogo],
  host: { 'data-host': '' },
  templateUrl: './preview.html',
})
export class GiftCardPreview {
  readonly amount = input<number | null>();
  readonly recipientName = input<string>();
  readonly senderName = input<string>();
  readonly message = input<string>();

  protected readonly i18n = useStoreI18n('components/GiftCard/Preview', MESSAGES);
  protected readonly nuxtApp = useApp();
  private readonly recipient = computed(() => this.recipientName()?.trim() ?? '');
  private readonly sender = computed(() => this.senderName()?.trim() ?? '');

  protected readonly addressLine = computed(() => {
    if (this.recipient() && this.sender()) {
      return this.i18n.t('for_from', { recipient: this.recipient(), sender: this.sender() });
    }
    if (this.recipient()) return this.i18n.t('for', { recipient: this.recipient() });
    if (this.sender()) return this.i18n.t('from', { sender: this.sender() });
    return '';
  });
}
