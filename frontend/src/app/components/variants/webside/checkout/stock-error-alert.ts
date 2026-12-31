import { Component, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './stock-error-alert.i18n';

@Component({
  selector: 'app-webside-checkout-stock-error-alert',
  imports: [UiAlert, UiBadge, UiButton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './stock-error-alert.html',
})
export class WebsideCheckoutStockErrorAlert {
  readonly stockError = input.required<{
    show: boolean;
    failedItems: Array<{
      productId: number;
      productName: string;
      available: number;
      requested: number;
    }>;
  }>();

  /** The order can be sent again now. The button says so and keeps the focus: it is never off. */
  readonly canRetry = input.required<boolean>();

  readonly dismiss = output<void>();
  readonly retry = output<void>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/StockErrorAlert', MESSAGES);
  protected readonly localePath = useLocalePath();

  protected onRetry() {
    if (this.canRetry()) this.retry.emit();
  }

  protected onOpenChange(open: boolean) {
    if (!open) this.dismiss.emit();
  }
}
