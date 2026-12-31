import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import type { CartItem } from '@shared/openapi/types.gen';
import { Anchor } from '@app/components/anchor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { QuantitySelector } from '@app/components/quantity/selector';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { useCartStore } from '@app/stores/cart';
import { cartLineProblem } from '@app/utils/cart-problems';
import { CART_REMOVE_TOAST_ID, pendingToastContent, showOrUpdateToast } from '@app/utils/toast';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './item-card.i18n';

/**
 * One cart line, as the boards draw it: the photograph on a sunken tile,
 * the brand and the name, the quantity stepper and "Remove", and the
 * line's price on the right, with "2 × unit" under it for more than one.
 * A cart line carries no prior price, so it announces no reduction.
 *
 * `compact` is the cart drawer's row: no brand, and an icon-only remove
 * beside the stepper. The quantity control is the shared
 * `QuantitySelector` (one write at a time, its buttons waiting for it,
 * revert on a refusal). Removing a line offers "Undo" in a toast, which
 * adds the same product and quantity back, while the product is sold. What
 * is wrong with a line is said over it (`Cart/LineProblem`).
 *
 * The cart payload carries no variant axes (the product page fetches
 * them per product), so the board's "Black · 20,000mAh" line is left
 * out rather than guessed from every attribute.
 */
@Component({
  selector: 'app-cart-item-card',
  imports: [Anchor, ImgWithFallback, ProductPricePerUnit, QuantitySelector, UiButton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './item-card.html',
})
export class CartItemCard {
  readonly cartItem = input.required<CartItem>();
  readonly compact = input(false, { transform: booleanAttribute });

  protected readonly cx = cx;

  private readonly urls = useUrls();
  protected readonly i18n = useStoreI18n('components/Cart/ItemCard', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  private readonly loadingIcon = useAppConfig().ui.icons.loading;
  private readonly cartStore = useCartStore();
  protected readonly name = computed(
    () => extractTranslated(this.cartItem().product, 'name', this.i18n.locale()) ?? '',
  );
  protected readonly link = computed(() => ({
    path: this.urls.productUrl(this.cartItem().product.id, this.cartItem().product.slug),
  }));
  protected readonly quantity = computed(() => this.cartItem().quantity ?? 1);
  private readonly notSold = computed(() => cartLineProblem(this.cartItem()) === 'not_sold');
  protected readonly removing = signal(false);

  protected async remove() {
    // The line is gone once Django deletes it, so "Undo" can only add the
    // same product and quantity back as a new line.
    const snapshot = {
      productId: this.cartItem().product.id,
      quantity: this.quantity(),
      name: this.name(),
      notSold: this.notSold(),
    };
    this.removing.set(true);
    showOrUpdateToast(
      this.toast,
      CART_REMOVE_TOAST_ID,
      pendingToastContent(this.loadingIcon, {
        title: this.i18n.t('toast.removing_title'),
        description: this.name(),
      }),
    );
    try {
      await this.cartStore.deleteCartItem(this.cartItem().id);
    } catch (error) {
      this.apiError.notify(CART_REMOVE_TOAST_ID, error, { title: this.i18n.t('toast.delete_failed') });
      return;
    } finally {
      this.removing.set(false);
    }

    showOrUpdateToast(this.toast, CART_REMOVE_TOAST_ID, {
      title: this.i18n.t('toast.removed_title'),
      description: this.i18n.t('toast.removed_description', { name: snapshot.name }),
      color: 'neutral',
      icon: 'i-lucide-trash-2',
      duration: 8000,
      // Django would refuse a product that is not sold any more.
      actions: snapshot.notSold
        ? []
        : [
            {
              label: this.i18n.t('toast.undo'),
              color: 'neutral',
              variant: 'outline',
              onClick: async (event?: Event) => {
                event?.stopPropagation?.();
                try {
                  await this.cartStore.createCartItem({ product: snapshot.productId, quantity: snapshot.quantity });
                } catch (error) {
                  this.apiError.notify('ItemCard:2', error, { title: this.i18n.t('toast.undo_failed') });
                }
              },
            },
          ],
    });
  }
}
