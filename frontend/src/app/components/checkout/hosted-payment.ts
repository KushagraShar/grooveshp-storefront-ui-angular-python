import { Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { OrderDetail, PaymentProviderEnum } from '@shared/openapi/types.gen';
import { useOrderCheckoutSession } from '@app/composables/use-order-checkout-session';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { describeApiError } from '@app/utils/api-error';
import type { DescribedApiError } from '@app/utils/api-error';
import { MESSAGES } from './hosted-payment.i18n';

/** What the shopper knows each provider by. */
const PROVIDER_NAMES: Record<PaymentProviderEnum, string> = {
  stripe: 'Stripe',
  viva_wallet: 'Viva Wallet',
};

/**
 * Takes the shopper to the page of the provider that takes the payment, Stripe
 * Checkout or Viva Smart Checkout: asks Django for it as it opens
 * (`useOrderCheckoutSession`) and sends the browser there. When there is none
 * it says why and offers to try again.
 *
 * One component for every provider and design. What is said of a try goes in a
 * live region that is there from the start: the button keeps the focus and the
 * page's alert the same words when a retry fails as well, so nothing else would
 * tell a screen reader.
 */
@Component({
  selector: 'app-checkout-hosted-payment',
  imports: [UiAlert, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './hosted-payment.html',
})
export class CheckoutHostedPayment {
  readonly order = input.required<OrderDetail>();
  readonly provider = input.required<PaymentProviderEnum>();

  readonly errored = output<DescribedApiError>();
  readonly redirecting = output<void>();

  protected readonly PROVIDER_NAMES = PROVIDER_NAMES;

  protected readonly i18n = useStoreI18n('components/Checkout/HostedPayment', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly orderCheckoutSession = useOrderCheckoutSession();
  protected readonly opening = signal(false);

  /** Why the last try opened no payment page: kept while it is tried again, so the button that was pressed stays. */
  protected readonly failure = signal<DescribedApiError | null>(null);

  protected readonly said = computed(() => {
    if (this.opening()) return this.i18n.t('redirecting_to_checkout');
    return this.failure() ? this.i18n.t('not_opened') : '';
  });

  constructor() {
    onMounted(() => this.openPaymentPage());
  }

  protected async openPaymentPage() {
    if (this.opening()) return;
    this.opening.set(true);

    try {
      const checkoutUrl = await this.orderCheckoutSession.open(
        this.order(),
        this.localePath({ name: 'checkout', query: { canceled: 'true' } }),
      );
      this.failure.set(null);
      this.redirecting.emit();
      window.location.href = checkoutUrl;
    } catch (error: unknown) {
      log.error({ action: 'checkout:paymentPage', provider: this.provider(), error });
      this.failure.set(
        describeApiError(error, {
          title: this.i18n.t('checkout_error'),
          fallback: this.i18n.t('checkout_session_error'),
          opensPayment: true,
        }),
      );
      this.errored.emit(this.failure()!);
    } finally {
      this.opening.set(false);
    }
  }
}
