import { emptyCheckoutForm } from '@app/utils/checkout-form';
import type { CheckoutFormState } from '@app/utils/checkout-form';

/** The checkout's form with what a spec fills in, the rest as the page starts it. */
export const makeCheckoutForm = (overrides: Partial<CheckoutFormState> = {}): CheckoutFormState => ({
  ...emptyCheckoutForm(),
  ...overrides,
});
