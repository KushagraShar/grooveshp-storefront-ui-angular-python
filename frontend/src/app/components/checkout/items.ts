import { Component } from '@angular/core';
import { UiSlot } from '@ui/core/slot';
import type { CartItem } from '@shared/openapi/types.gen';
import { Anchor } from '@app/components/anchor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { useCartStore } from '@app/stores/cart';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './items.i18n';

/**
 * The order summary's lines, as the boards draw them: the photograph on
 * a sunken tile with the quantity on a badge, the name, and the line's
 * price. A long cart scrolls inside the summary rather than pushing the
 * total out of view.
 */
@Component({
  selector: 'app-checkout-items',
  imports: [Anchor, ImgWithFallback, ProductPricePerUnit, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './items.html',
})
export class CheckoutItems {
  protected readonly urls = useUrls();
  protected readonly i18n = useStoreI18n('components/Checkout/Items', MESSAGES);
  protected readonly cartStore = useCartStore();
  protected readonly nameOf = (item: CartItem) => extractTranslated(item.product, 'name', this.i18n.locale()) ?? '';
}
