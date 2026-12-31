import { Component, computed, input, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useApp } from '@core/app-context';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { useToast } from '@ui/toast/use-toast';
import type { CartItem } from '@shared/openapi/types.gen';
import { Anchor } from '@app/components/anchor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { QuantitySelector } from '@app/components/quantity/selector';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useText } from '@app/composables/use-text';
import { useUrls } from '@app/composables/use-urls';
import { useCartStore } from '@app/stores/cart';
import { cartLineProblem } from '@app/utils/cart-problems';
import { CART_REMOVE_TOAST_ID, pendingToastContent, showOrUpdateToast } from '@app/utils/toast';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './item-card.i18n';

@Component({
  selector: 'app-webside-cart-item-card',
  imports: [Anchor, ImgWithFallback, ProductPricePerUnit, QuantitySelector, UiButton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './item-card.html',
})
export class WebsideCartItemCard {
  readonly cartItem = input.required<CartItem>();

  protected readonly urls = useUrls();
  protected readonly i18n = useStoreI18n('components/variants/webside/Cart/ItemCard', MESSAGES);
  private readonly nuxtApp = useApp();
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  private readonly loadingIcon = useAppConfig().ui.icons.loading;
  private readonly cartStore = useCartStore();
  protected readonly text = useText();

  protected readonly alt = computed(() => {
    return extractTranslated(this.cartItem?.()?.product, 'name', this.i18n.locale());
  });

  private readonly notSold = computed(() => cartLineProblem(this.cartItem()) === 'not_sold');

  // While the line is being removed its button waits (`:loading`): a second
  // tap would ask Django to delete a line that is already gone, and say it
  // failed.
  protected readonly removing = signal(false);

  protected readonly deleteCartItemEvent = async ({ cartItemId }: { cartItemId: number }) => {
    // Snapshot the product + quantity before deletion so the toast's
    // Undo action can re-create the same line. Once the backend deletes
    // the row, cartItem.id is gone forever — we can only add a fresh
    // line via createCartItem.
    const snapshot = {
      productId: this.cartItem()?.product?.id,
      quantity: this.cartItem()?.quantity ?? 1,
      name: this.alt(),
      notSold: this.notSold(),
    };

    showOrUpdateToast(
      this.toast,
      CART_REMOVE_TOAST_ID,
      pendingToastContent(this.loadingIcon, {
        title: this.i18n.t('toast.removing_title'),
        description: snapshot.name,
      }),
    );
    this.removing.set(true);
    try {
      await this.cartStore.deleteCartItem(cartItemId);
    } catch (err) {
      this.apiError.notify(CART_REMOVE_TOAST_ID, err, { title: this.i18n.t('toast.delete_failed') });
      return;
    } finally {
      this.removing.set(false);
    }

    if (!snapshot.productId) {
      this.toast.remove(CART_REMOVE_TOAST_ID);
      return;
    }

    showOrUpdateToast(this.toast, CART_REMOVE_TOAST_ID, {
      title: this.i18n.t('toast.removed_title'),
      description: this.i18n.t('toast.removed_description', { name: snapshot.name }),
      color: 'neutral',
      icon: 'i-heroicons-trash',
      duration: 8000,
      // Django would refuse a product that is not sold any more.
      actions: snapshot.notSold
        ? []
        : [
            {
              label: this.i18n.t('toast.undo'),
              color: 'primary',
              variant: 'subtle',
              onClick: async (event?: Event) => {
                event?.stopPropagation?.();
                try {
                  await this.cartStore.createCartItem({
                    product: snapshot.productId!,
                    quantity: snapshot.quantity,
                  });
                } catch (err) {
                  this.apiError.notify('webside-ItemCard:2', err, { title: this.i18n.t('toast.undo_failed') });
                }
              },
            },
          ],
    });
  };

  protected readonly formattedPrice = computed(() => {
    return this.cartItem()?.finalPrice ? this.nuxtApp.$i18n.n(this.cartItem().finalPrice, 'currency') : '-';
  });

  protected readonly formattedTotal = computed(() => {
    return this.cartItem()?.totalPrice ? this.nuxtApp.$i18n.n(this.cartItem().totalPrice, 'currency') : '-';
  });
}
