import { Component, computed, input, output, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { useToast } from '@ui/toast/use-toast';
import type { OrderDetail, PaymentProviderEnum } from '@shared/openapi/types.gen';
import { CheckoutHostedPayment } from '@app/components/checkout/hosted-payment';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { DescribedApiError } from '@app/utils/api-error';
import { focusPlace } from '@app/utils/place-in-page';
import { MESSAGES } from './online-payment-view.i18n';

@Component({
  selector: 'app-webside-checkout-online-payment-view',
  imports: [CheckoutHostedPayment, UiButton, UiCard, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './online-payment-view.html',
})
export class WebsideCheckoutOnlinePaymentView {
  readonly order = input.required<OrderDetail>();
  readonly provider = input.required<PaymentProviderEnum>();

  readonly paymentError = output<DescribedApiError>();
  readonly backToForm = output<void>();

  private readonly headingRef = viewChild<ElementRef<HTMLElement>>('headingRef');
  private readonly heading = computed(() => this.headingRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/OnlinePaymentView', MESSAGES);
  private readonly toast = useToast();

  protected readonly onRedirecting = () => {
    this.toast.add({ title: this.i18n.t('redirecting'), color: 'info' });
  };

  constructor() {
    onMounted(() => focusPlace(this.heading()!));
  }
}
