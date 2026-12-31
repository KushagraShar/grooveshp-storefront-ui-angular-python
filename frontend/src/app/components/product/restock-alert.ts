import { booleanAttribute, Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { ProductAlertKindEnum } from '@shared/openapi/types.gen';
import { useProductActiveAlert } from '@app/composables/use-product-alert';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductNotifyMe } from './notify-me';
import { MESSAGES } from './restock-alert.i18n';

/**
 * "Notify me" for a sold-out product: a compact button that opens the
 * alerts dialog (`ProductNotifyMe`) on the restock alert. A bell and a short
 * label, or the bell alone (`iconOnly`), with the full sentence as its
 * accessible name; once the signed-in shopper has set the alert, a ringing
 * bell and "on", and the dialog shows the alert and turns it off. The dialog
 * mounts on the first open. A listing payload carries no price-alert flag,
 * so this offers the restock alert only; the product page offers both.
 *
 * The platform's restock control wherever a product is listed: the product
 * card, where it takes the add-to-cart button's places, and through
 * `resolvePart('product_restock_alert')` any shared component that sells one
 * product. The caller places it (its classes go on the button) and decides
 * when it shows (sold out, alerts on).
 */
@Component({
  selector: 'app-product-restock-alert',
  imports: [ProductNotifyMe, UiButton],
  host: { 'data-host': '' },
  templateUrl: './restock-alert.html',
})
export class ProductRestockAlert {
  readonly productId = input.required<number>();
  readonly productName = input.required<string>();
  readonly productImage = input<string | null>();

  /** The bell alone, square, its name for a screen reader (a phone's card). */
  readonly iconOnly = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Product/RestockAlert', MESSAGES);
    const notify = reactiveState({ mounted: false, open: false, kind: 'restock' as ProductAlertKindEnum });
    const { activeAlert } = useProductActiveAlert({ productId: () => this.productId(), kind: () => 'restock' });
    const accessibleName = computed(() => (activeAlert() ? t('active_name') : t('notify_name')));
    return { t, notify, activeAlert, accessibleName };
  });
}
