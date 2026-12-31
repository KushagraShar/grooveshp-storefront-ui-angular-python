import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { useToast } from '@ui/toast/use-toast';
import { useCopy } from '@app/composables/use-copy';
import { useProductPromotions } from '@app/composables/use-public-promotions';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideProductOfferRow } from './offer-row';
import { MESSAGES } from './offers.i18n';

/**
 * "This product has offers" — the product page's offer panel.
 *
 * Automatic promotions only reveal themselves once the cart already
 * qualifies, and a coupon only once it is typed, so a shopper standing
 * on a product page could not tell that this exact item is 20% off or
 * is the gift on a 59 € order. Django resolves scope and exclusions
 * with the same rules the cart engine uses and returns the RELATION
 * that makes each offer relevant, so nothing here is guessed from
 * `targetScope`.
 *
 * The specific offers (the promotion names this product, gives it away,
 * or targets its category) render open; store-wide ones collapse behind
 * a toggle. Every live promotion applies to every product on an
 * ORDER-scoped campaign, so leading with those would bury the one line
 * that is actually about the item in front of the shopper.
 *
 * Two-tier gate, fail CLOSED — plan flag AND merchant runtime setting,
 * the commercial-feature pattern. Django applies the same two tiers and
 * answers 404, so an ungated request renders nothing either way.
 */
@Component({
  selector: 'app-webside-product-offers',
  imports: [UiBadge, UiButton, UiCollapsible, UiIcon, UiSlot, WebsideProductOfferRow],
  host: { 'data-host': '' },
  templateUrl: './offers.html',
})
export class WebsideProductOffers {
  readonly productId = input.required<number>();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Product/Offers', MESSAGES);
    const localePath = useLocalePath();
    const toast = useToast();
    const { copy, isSupported: clipboardSupported } = useCopy();
    const { rows, specific, storeWide } = await useProductPromotions(() => this.productId());
    async function copyCode(code: string) {
      if (!(await copy(code, { reveal: true }))) return;
      toast.add({
        title: t('promotion.code_copied'),
        description: code,
        color: 'success',
        icon: 'i-heroicons-clipboard-document-check',
      });
    }
    return { t, localePath, clipboardSupported, rows, specific, storeWide, copyCode };
  });
}
