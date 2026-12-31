import { definePlugin, onAppReady } from '@core/app-context';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useCartNotice } from '@app/composables/use-cart-notice';

/**
 * Says what an answer told of the cart before there was a page to say it on
 * (`useCartNotice`): while the server drew one, or on the way through a cart
 * link. Not on the page builder's pages, which are no shopper's visit.
 */
export default definePlugin({
  name: 'cart-notice',
  setup() {
    if (useBuilderSurface()) return;
    const { tellKept } = useCartNotice();
    onAppReady(tellKept);
  },
});
