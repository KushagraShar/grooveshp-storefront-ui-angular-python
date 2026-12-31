import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { MESSAGES } from './guest-loyalty-cta.i18n';

/**
 * A guest's invitation to the store's points on the payment page: what
 * this order would earn (`getPotentialPoints`) and a link to sign up.
 * Self-gated on the store's program.
 */
@Component({
  selector: 'app-checkout-guest-loyalty-cta',
  imports: [UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './guest-loyalty-cta.html',
})
export class CheckoutGuestLoyaltyCTA {
  protected readonly i18n = useStoreI18n('components/Checkout/GuestLoyaltyCTA', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly cartStore = useCartStore();
  private readonly enabled = useStoreFeature('loyalty');
  protected readonly shouldShow = computed(() => this.enabled() && this.cartStore.getPotentialPoints() > 0);
}
