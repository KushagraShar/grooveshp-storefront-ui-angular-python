import { Component, computed } from '@angular/core';
import { useRoute } from '@core/routing/router';
import { UiContainer } from '@ui/container/container';
import { CheckoutStillChecking } from '@app/components/checkout/still-checking';

// Where `/checkout/viva-return` sends a shopper back from paying when it got
@Component({
  selector: 'app-checkout-checking-page',
  imports: [CheckoutStillChecking, UiContainer],
  host: { 'data-host': '' },
  template: `
    <ui-container rootClass="py-8 lg:py-12">
      <app-checkout-still-checking [again]="again()" />
    </ui-container>
  `,
})
export class CheckoutCheckingPage {
  private readonly route = useRoute();

  protected readonly again = computed(() => {
    const payment = new URLSearchParams();
    for (const key of ['s', 't']) {
      const value = this.route.query[key];
      if (typeof value === 'string') payment.set(key, value);
    }
    return payment.size ? `/checkout/viva-return?${payment}` : undefined;
  });
}
