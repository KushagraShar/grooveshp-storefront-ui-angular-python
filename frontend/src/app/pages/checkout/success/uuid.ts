import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { writeCheckoutArrival } from '@app/utils/checkout-arrival';

// Where a payment provider returns a shopper, and an older link lands. It holds
@Component({
  selector: 'app-checkout-success-uuid-page',
  host: { 'data-host': '' },
  template: ` <div class="min-h-[60vh]"></div> `,
})
export class CheckoutSuccessUuidPage {
  private readonly route = useRoute();
  private readonly localePath = useLocalePath();

  private readonly first = (value: unknown) => {
    const one = Array.isArray(value) ? value[0] : value;
    return typeof one === 'string' ? one : undefined;
  };

  constructor() {
    onMounted(async () => {
      const orderUuid = this.first((this.route.params as Record<string, unknown>).uuid);
      if (!orderUuid) return;
      writeCheckoutArrival({
        orderUuid,
        sessionId: this.first(this.route.query.session_id),
        vivaOrderCode: this.first(this.route.query.s),
      });
      await navigateTo(this.localePath({ name: 'checkout-success' }), { replace: true });
    });
  }
}
