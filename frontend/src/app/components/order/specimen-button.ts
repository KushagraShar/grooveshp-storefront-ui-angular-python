import { Component, input, signal } from '@angular/core';
import { log } from '@core/log';
import { UiButton } from '@ui/button/button';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { isRateLimitedClientError } from '@app/utils/error';
import { MESSAGES } from './specimen-button.i18n';

/**
 * The watermarked specimen receipt of a demo store's order, offered next
 * to the real receipt. It is not a tax document, so the label says so.
 * Django builds the PDF on the request and answers 403, 404 or 429
 * instead when it will not, so the button fetches the file, saves it and
 * names a refusal in a toast, rather than navigating to an error page.
 *
 * A guest's order is identified by its `uuid` (the confirmation link's),
 * a signed-in shopper's by their session. Shared by both component
 * trees; each page decides whether to mount it from
 * `OrderDetail.hasSpecimenReceipt`.
 */
@Component({
  selector: 'app-order-specimen-button',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './specimen-button.html',
})
export class OrderSpecimenButton {
  readonly orderId = input.required<number>();
  readonly uuid = input<string>();
  readonly size = input<'sm' | 'md' | 'lg'>();
  readonly variant = input<'outline' | 'ghost'>();

  protected readonly i18n = useStoreI18n('components/Order/SpecimenButton', MESSAGES);
  private readonly apiError = useApiError();
  protected readonly fetching = signal(false);

  protected async download() {
    this.fetching.set(true);
    try {
      const pdf = await $api<Blob>(`/api/orders/${this.orderId()}/specimen`, {
        method: 'GET',
        query: this.uuid() ? { uuid: this.uuid()! } : undefined,
        responseType: 'blob',
      });
      const url = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = url;
      link.download = `specimen-${this.orderId()}.pdf`;
      link.click();
      // After the click: the browser reads the blob once the download starts.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      log.error({ action: 'order:specimen:download', error });
      const status = (error as { status?: number }).status;
      this.apiError.notify('order:specimen', error, {
        title: this.i18n.t('error_title'),
        fallback: isRateLimitedClientError(error)
          ? this.i18n.t('error_rate_limited')
          : status === 404
            ? this.i18n.t('error_missing')
            : this.i18n.t('error_description'),
      });
    } finally {
      this.fetching.set(false);
    }
  }
}
