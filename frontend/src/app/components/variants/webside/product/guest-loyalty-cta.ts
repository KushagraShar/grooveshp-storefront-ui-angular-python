import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { PAGE_CONTENT } from '@app/utils/place-in-page';
import { MESSAGES } from './guest-loyalty-cta.i18n';

@Component({
  selector: 'app-webside-product-guest-loyalty-cta',
  imports: [LinkTo, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './guest-loyalty-cta.html',
})
export class WebsideProductGuestLoyaltyCTA {
  readonly potentialPoints = input.required<number>();

  protected readonly PAGE_CONTENT = PAGE_CONTENT;

  protected readonly i18n = useStoreI18n('components/variants/webside/Product/GuestLoyaltyCTA', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  private readonly enabled = useStoreFeature('loyalty');
  protected readonly shouldShow = computed(() => this.enabled() && this.potentialPoints() > 0);
}
