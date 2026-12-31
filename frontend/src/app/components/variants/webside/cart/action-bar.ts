import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './action-bar.i18n';

/**
 * Webside's phone checkout bar on the cart page: the total and the
 * checkout button, docked edge to edge like its tab bar and its sticky
 * add-to-cart bar (`--dock-*` in src/styles/main.css), so checking out
 * never waits on a scroll past the lines. From `lg` up the summary card's
 * own button does the job and the bar is gone, and so is its room in the
 * dock (`data-dock-until-lg`).
 */
@Component({
  selector: 'app-webside-cart-action-bar',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './action-bar.html',
})
export class WebsideCartActionBar {
  readonly total = input.required<number>();

  /** A line the checkout would refuse keeps the shopper from it until fixed (`cartStore.hasProblems`). */
  readonly blocked = input.required<boolean>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Cart/ActionBar', MESSAGES);
  protected readonly localePath = useLocalePath();
}
