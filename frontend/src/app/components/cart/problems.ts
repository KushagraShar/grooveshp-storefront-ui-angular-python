import { Component, computed, input } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { CART_LINE_PROBLEMS } from '@app/utils/cart-problems';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './problems.i18n';

/**
 * What keeps the cart from the checkout, over its lines in every design: the
 * products by name, under what is wrong with them. A long cart has the line
 * itself far below. Drawn while there is something to say
 * (`cartStore.hasProblems`).
 */
@Component({
  selector: 'app-cart-problems',
  imports: [UiAlert, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './problems.html',
})
export class CartProblems {
  readonly rootClass = input<ClassValue>();

  protected readonly i18n = useStoreI18n('components/Cart/Problems', MESSAGES);
  private readonly cartStore = useCartStore();

  protected readonly groups = computed(() =>
    CART_LINE_PROBLEMS.flatMap((kind) => {
      const names = this.cartStore
        .problemLines()
        .filter(({ problem }) => problem === kind)
        .map(({ item }) => extractTranslated(item.product, 'name', this.i18n.locale()));
      return names.length ? [{ kind, text: this.i18n.t(kind, { names: names.join(', ') }, names.length) }] : [];
    }),
  );
}
