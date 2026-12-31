import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiContainer } from '@ui/container/container';
import { UiLink } from '@ui/link/link';
import { LEGAL_ROUTE_SLUGS } from '@shared/utils/legal-pages';
import { CookieSettingsButton } from '@app/components/cookie/settings-button';
import { MerchantIdentity } from '@app/components/merchant-identity';
import { WithdrawalLink } from '@app/components/withdrawal-link';
import { useFooterContentPages } from '@app/composables/use-footer-content-pages';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './legal-footer.i18n';

/**
 * The checkout's foot, as the boards draw it: the documents the shopper
 * agrees to and the store's phone, on one quiet line. The checkout has
 * no site footer, and these are what a shopper looks for before paying.
 * With no site footer it links the withdrawal function itself, which is on
 * every page, and the cookie settings, which the banner says are at the
 * bottom of every page, and says who sells, in the small print of the site
 * footer (N. 4919/2022 art. 22 §3-4 wants it on the e-shop, "σε εμφανές σημείο").
 *
 * Terms and privacy are seeded for every store, so they are always
 * linked, like the site footer does; the return policy only when the
 * store has published one. The phone and the email are the merchant's published
 * contact (`useMerchantIdentity`).
 *
 * Drawn by the default design's frame of the checkout
 * (`ChromeCheckoutFrame`), below the sections a store adds.
 */
@Component({
  selector: 'app-checkout-legal-footer',
  imports: [CookieSettingsButton, MerchantIdentity, UiContainer, UiLink, WithdrawalLink],
  host: { 'data-host': '' },
  templateUrl: './legal-footer.html',
})
export class CheckoutLegalFooter {
  protected readonly i18n = useStoreI18n('components/Checkout/LegalFooter', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly footerContentPages = useFooterContentPages();
  private readonly merchantIdentity = useMerchantIdentity();
  protected readonly tenantStore = useTenantStore();

  protected readonly links = computed(() => [
    { label: this.i18n.t('terms'), to: this.localePath('terms-of-use') },
    { label: this.i18n.t('privacy'), to: this.localePath('privacy-policy') },
    ...(this.footerContentPages.published().has(LEGAL_ROUTE_SLUGS['return-policy'])
      ? [{ label: this.i18n.t('returns'), to: this.localePath('return-policy') }]
      : []),
  ]);

  protected readonly phone = computed(() => this.merchantIdentity.identity()?.phone?.trim() || null);
  protected readonly email = computed(() => this.merchantIdentity.identity()?.email?.trim() || null);
}
