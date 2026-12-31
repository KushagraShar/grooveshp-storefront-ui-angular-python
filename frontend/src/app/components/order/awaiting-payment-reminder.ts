import { Component, input } from '@angular/core';
import type { ClassValue } from '@ui/core/tv';
import { useAwaitingPaymentOrder } from '@app/composables/use-awaiting-payment-order';
import { OrderPayNow } from './pay-now';

/**
 * On the cart and the checkout, in every design: the order this browser
 * placed that still waits for its online payment, with «Pay now» and a link
 * to it (`useAwaitingPaymentOrder`, `OrderPayNow`). Nothing until the page
 * has mounted, and nothing without such an order.
 */
@Component({
  selector: 'app-order-awaiting-payment-reminder',
  imports: [OrderPayNow],
  host: { 'data-host': '' },
  template: `
    @if (order()) {
      <app-order-pay-now [order]="order()!" [reminder]="true" [rootClass]="rootClass()" />
    }
  `,
})
export class OrderAwaitingPaymentReminder {
  readonly rootClass = input<ClassValue>();

  protected readonly order = useAwaitingPaymentOrder();
}
