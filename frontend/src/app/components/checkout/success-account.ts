import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './success-account.i18n';

/**
 * The thank-you page's offer to a signed-out buyer: save the details in an
 * account made with the order's email (`useCheckoutSuccess`'s
 * `offersAccount`). Each design puts its own sign-up form in the slot, so
 * the terms box, the newsletter box and the allauth flow are the sign-up
 * page's. Once the account verifies that address, Django moves this order
 * and the other guest orders placed with it into the account.
 */
@Component({
  selector: 'app-checkout-success-account',
  host: { 'data-host': '' },
  template: `
    <section aria-labelledby="success-account" class="flex flex-col gap-4" [class]="cx(rootClass())">
      <div class="flex flex-col gap-1">
        <h2 id="success-account" class="text-xl font-bold text-highlighted">{{ i18n.t('title') }}</h2>
        <p class="text-toned">{{ i18n.t('lead', { email: email() }) }}</p>
      </div>
      <ng-content />
    </section>
  `,
})
export class CheckoutSuccessAccount {
  readonly email = input.required<string>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Checkout/SuccessAccount', MESSAGES);
}
