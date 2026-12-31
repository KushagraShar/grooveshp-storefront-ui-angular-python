import { Component, signal } from '@angular/core';
import { onDestroy, onMounted } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useCartDrawer } from '@app/composables/use-cart-drawer';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { CartDrawer } from './drawer';

/**
 * The cart drawer, for every design: the layout mounts this once, and any
 * cart control (a design's header button, the tab bar's Cart, an add to
 * cart) opens the drawer through `useCartDrawer().show()`.
 *
 * The drawer itself is loaded the first time something opens it and stays
 * mounted after, so a page nobody opens a cart on never loads it.
 */
@Component({
  selector: 'app-cart-drawer-host',
  imports: [CartDrawer],
  host: { 'data-host': '' },
  template: `
    @if (cartEnabled() && requested()) {
      @defer (on immediate; hydrate on interaction; hydrate when true) {
        <app-cart-drawer />
      }
    }
  `,
})
export class CartDrawerHost {
  protected readonly cartEnabled = useStoreFeature('cart');
  private readonly cartDrawer = useCartDrawer();
  protected readonly requested = signal(this.cartDrawer.open());

  constructor() {
    watch(this.cartDrawer.open, (isOpen) => {
      if (isOpen) this.requested.set(true);
    });
    // The cart controls switch from links to the drawer once it can open.
    onMounted(() => {
      this.cartDrawer.ready.set(true);
    });
    onDestroy(() => {
      this.cartDrawer.ready.set(false);
    });
  }
}
