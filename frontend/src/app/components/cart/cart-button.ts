import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { UiChip } from '@ui/chip/chip';
import { UiDynamic } from '@ui/core/dynamic';
import { UiIcon } from '@ui/icon/icon';
import { useCartDrawer } from '@app/composables/use-cart-drawer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { MESSAGES } from './cart-button.i18n';

const CART_ICON = 'i-lucide-shopping-bag';

const button: ButtonOptions = {
  color: 'neutral',
  variant: 'ghost',
  square: true,
  class: 'max-sm:min-h-11 max-sm:min-w-11',
};

/**
 * The header's cart: an icon button with the item count on it.
 *
 * The count is the accent — the colour the design keeps for buying —
 * and turns amber when a line has a stock problem, so the shopper sees
 * it before reaching the cart. It is hidden while the cart loads and
 * while it is empty: a "0" bubble says nothing a bare icon does not.
 *
 * The count is drawn on the client only. The header is part of the
 * cached anonymous render, so the server cannot know it — and a server
 * label that differs from the client's would show first and change
 * under the shopper.
 *
 * Once the page is running it opens the cart drawer; until then (the
 * server render, a page still hydrating) it is a plain link to the cart.
 *
 * The count sits on the bag's top-right corner: it is anchored to the
 * icon, not to the 44px button around it, where an inset chip covers
 * half the bag on a phone.
 */
@Component({
  selector: 'app-cart-button',
  imports: [UiChip, UiDynamic, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './cart-button.html',
})
export class CartButton {
  protected readonly UiButton = UiButton;

  protected readonly mounted = useMounted();

  protected readonly CART_ICON = CART_ICON;
  protected readonly button = button;

  protected readonly cartStore = useCartStore();

  protected readonly i18n = useStoreI18n('components/Cart/CartButton', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly drawer = useCartDrawer();
  protected readonly count = computed(() => Number(this.cartStore.getCartTotalItems()) || 0);

  // Capped at "99+" so a runaway count (a big saved cart, a synced
  // multi-session cart) neither overflows the chip nor distorts the
  // button's tap target.
  protected readonly displayCount = computed<string | number>(() => (this.count() > 99 ? '99+' : this.count()));

  protected readonly label = computed(() =>
    this.count() ? this.i18n.t('cart_with_items', { count: this.count() }, this.count()) : this.i18n.t('cart'),
  );
}
