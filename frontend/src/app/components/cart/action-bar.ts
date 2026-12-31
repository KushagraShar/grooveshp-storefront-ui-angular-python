import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './action-bar.i18n';

/**
 * The phone's floating checkout bar on the cart page: the total and the
 * checkout button, above the tab bar when there is one, so checking out
 * never waits on a scroll past the lines. From `lg` up the summary
 * card's own button does the job and this bar is gone.
 */
@Component({
  selector: 'app-cart-action-bar',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './action-bar.html',
})
export class CartActionBar {
  readonly total = input.required<number>();

  /** A line the checkout would refuse keeps the shopper from it until fixed (`cartStore.hasProblems`). */
  readonly blocked = input.required<boolean>();

  protected readonly i18n = useStoreI18n('components/Cart/ActionBar', MESSAGES);
  protected readonly localePath = useLocalePath();
}
