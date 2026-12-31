import { Component, computed, input } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import type { ClassValue } from '@ui/core/tv';
import type { CartItem } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { cartLineProblem } from '@app/utils/cart-problems';
import { MESSAGES } from './line-problem.i18n';

/**
 * What is wrong with one cart line, and what to do about it, over the line
 * wherever one is drawn: the cart page of every design and the drawer.
 * Nothing for a line the checkout takes.
 */
@Component({
  selector: 'app-cart-line-problem',
  imports: [UiAlert],
  host: { 'data-host': '' },
  templateUrl: './line-problem.html',
})
export class CartLineProblem {
  readonly cartItem = input.required<CartItem>();
  readonly rootClass = input<ClassValue>();

  protected readonly i18n = useStoreI18n('components/Cart/LineProblem', MESSAGES);
  protected readonly problem = computed(() => cartLineProblem(this.cartItem()));

  /** Fewer units may still be bought; the other two can only be removed. */
  protected readonly short = computed(() => this.problem() === 'short');
}
