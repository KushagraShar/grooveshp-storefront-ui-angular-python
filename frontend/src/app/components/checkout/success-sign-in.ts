import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { CheckoutNotice } from './notice';
import { MESSAGES } from './success-sign-in.i18n';

/**
 * The thank-you page of an order that belongs to an account now, opened
 * signed out (`useCheckoutSuccess`'s `signInRequired`): Django joins a
 * guest's orders to the account that verifies their address, and from then
 * on only that account opens them. The sign-in brings the shopper back to
 * this page (`useAuthLinks`), in its language. Every design draws it.
 */
@Component({
  selector: 'app-checkout-success-sign-in',
  imports: [CheckoutNotice, UiButton],
  host: { 'data-host': '' },
  template: `
    <app-checkout-notice icon="i-lucide-user-round-check" [title]="i18n.t('title')" [lead]="i18n.t('lead')">
      <ui-button [label]="i18n.t('sign_in')" [to]="localePath(authLinks.signIn())" color="neutral" size="lg" />
    </app-checkout-notice>
  `,
})
export class CheckoutSuccessSignIn {
  protected readonly i18n = useStoreI18n('components/Checkout/SuccessSignIn', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly authLinks = useAuthLinks();
}
