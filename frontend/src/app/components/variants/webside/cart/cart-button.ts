import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { UiChip } from '@ui/chip/chip';
import { orDefault } from '@ui/core/theme';
import { useCartDrawer } from '@app/composables/use-cart-drawer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { MESSAGES } from './cart-button.i18n';

@Component({
  selector: 'app-webside-cart-button',
  imports: [UiButton, UiChip],
  host: { 'data-host': '' },
  templateUrl: './cart-button.html',
})
export class WebsideCartButton {
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('xl', {
    transform: orDefault<ButtonOptions['size']>('xl'),
  });

  /**
   * Webside's header cart: its cart icon with the item count, as webside's
   * board draws it. It opens the cart drawer every design shares once the
   * drawer can open (`useCartDrawer().ready`); until then (the server
   * render, a page still hydrating) it is a link to the cart page.
   */
  protected readonly cartStore = useCartStore();

  protected readonly i18n = useStoreI18n('components/variants/webside/Cart/CartButton', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly cartDrawer = useCartDrawer();

  // The count in the accent, as webside's board draws it, in the accent's own
  // text colour: white reads at 6.5:1 on the light accent and 4.7:1 on the
  // dark one, where white on the green read at 3.2:1 (the UI library pairs a fill
  // with the inverted text, near-black in the dark scheme: 3.7:1).
  protected readonly color = computed(() => {
    if (this.cartStore.hasProblems()) return 'warning';
    return 'secondary';
  });

  // Cap the badge at "99+" so a runaway count (returning customer with a
  // big saved cart, or a synced multi-session cart) doesn't overflow the
  // `ui-chip` and distort the cart-icon tap target.
  protected readonly displayCount = computed<string | number>(() => {
    const n = Number(this.cartStore.getCartTotalItems()) || 0;
    return n > 99 ? '99+' : n;
  });

  protected openDrawer(event: MouseEvent) {
    if (this.cartDrawer.ready()) this.cartDrawer.show(event.currentTarget);
  }
}
