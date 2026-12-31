import { useApp } from '@core/app-context';
import { useCookie } from '@core/cookie';
import { isServer } from '@core/platform';
import { useToast } from '@ui/toast/use-toast';
import { CART_NOTICE_COOKIE, CART_NOTICE_LEFT_OUT } from '@shared/constants/cart-notice';
import type { Cart } from '@shared/openapi/types.gen';
import { CART_NOTICE_COOKIE_OPTIONS } from '@shared/utils/cart-notice';
import { CART_NOTICE_TOAST_ID, showOrUpdateToast } from '@app/utils/toast';

/**
 * Tells the shopper that products were left out of their cart. Django says it
 * in one answer with the cart (`mergeWarning`) and in no other, so every
 * answer goes through `tell` as it arrives (`stores/cart.ts`), used or not.
 *
 * In the browser it is said at once. While the server draws the page the fact is
 * kept in a cookie instead (`CART_NOTICE_COOKIE`), since the page may still turn
 * out to be a redirect; `tellKept` says it on the first page that is live
 * (`plugins/cart-notice.ts`).
 *
 * The sentence is the storefront's, not `mergeWarning`'s own: the request that
 * was answered may have been in another language than the page that says it.
 */
export function useCartNotice() {
  const { $i18n } = useApp();
  const toast = useToast();
  const kept = useCookie<string | null>(CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_OPTIONS);

  function say() {
    showOrUpdateToast(toast, CART_NOTICE_TOAST_ID, {
      // Read when it is drawn, so it follows the page's language, which a shopper who signs in may have saved another of.
      title: () => $i18n.t('cart.left_out'),
      color: 'warning',
      icon: 'i-lucide-triangle-alert',
      // Until it is closed: what was left out is said nowhere else.
      duration: 0,
    });
  }

  function tell(cart: Pick<Cart, 'mergeWarning'> | null) {
    if (!cart?.mergeWarning) return;
    if (isServer) kept.set(CART_NOTICE_LEFT_OUT);
    else say();
  }

  function tellKept() {
    if (kept() !== CART_NOTICE_LEFT_OUT) return;
    say();
    kept.set(null);
  }

  return { tell, tellKept };
}
