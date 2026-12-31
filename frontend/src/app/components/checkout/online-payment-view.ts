import { Component, computed, input, output, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useId } from '@core/id';
import { onMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { useToast } from '@ui/toast/use-toast';
import type { OrderDetail, PaymentProviderEnum } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { DescribedApiError } from '@app/utils/api-error';
import { focusPlace } from '@app/utils/place-in-page';
import { CheckoutHostedPayment } from './hosted-payment';
import { MESSAGES } from './online-payment-view.i18n';

@Component({
  selector: 'app-checkout-online-payment-view',
  imports: [CheckoutHostedPayment, UiButton],
  host: { 'data-host': '' },
  templateUrl: './online-payment-view.html',
})
export class CheckoutOnlinePaymentView {
  readonly order = input.required<OrderDetail>();
  readonly provider = input.required<PaymentProviderEnum>();

  readonly paymentError = output<DescribedApiError>();
  readonly backToForm = output<void>();

  private readonly headingRef = viewChild<ElementRef<HTMLElement>>('headingRef');
  private readonly heading = computed(() => this.headingRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Checkout/OnlinePaymentView', MESSAGES);
  private readonly toast = useToast();
  protected readonly headingId = useId();

  protected readonly onRedirecting = () => {
    this.toast.add({ title: this.i18n.t('redirecting'), color: 'info' });
  };

  constructor() {
    onMounted(() => focusPlace(this.heading()!));
  }
}
