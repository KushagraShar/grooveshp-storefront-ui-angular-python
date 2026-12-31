import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { MESSAGES } from './guest-loyalty-cta.i18n';

@Component({
  selector: 'app-webside-checkout-guest-loyalty-cta',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './guest-loyalty-cta.html',
})
export class WebsideCheckoutGuestLoyaltyCTA {
  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/GuestLoyaltyCTA', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly cartStore = useCartStore();
  private readonly enabled = useStoreFeature('loyalty');
  protected readonly shouldShow = computed(() => this.enabled() && this.cartStore.getPotentialPoints() > 0);
}
