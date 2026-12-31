import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useSiteConfig } from '@core/runtime-config';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { shopYear } from '@shared/utils/shop-day';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useStoreAssuranceFacts } from '@app/composables/use-store-assurance-facts';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './legal.i18n';

/**
 * The footer's last line in webside's design: the copyright, then how the
 * store takes payment and which carriers it ships with («Κάρτα ·
 * Αντικαταβολή · ACS · BOX NOW»), read from its pay ways and its shipping
 * policy (`useStoreAssuranceFacts`), never typed, and the cookie settings
 * where the store has optional services to consent to.
 *
 * `stacked` is the phone's: the copyright on its own line over the rest,
 * centred. Otherwise the two halves sit at either end of one row.
 */
@Component({
  selector: 'app-webside-footer-legal',
  imports: [LinkTo],
  host: { 'data-host': '' },
  templateUrl: './legal.html',
})
export class WebsideFooterLegal {
  readonly stacked = input(false, { transform: booleanAttribute });

  /** The store leaves the ways to pay and the carriers out of its footer. */
  readonly hidePayments = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const siteConfig = useSiteConfig();
    const localePath = useLocalePath();
    const { t } = useStoreI18n('components/variants/webside/Footer/Legal', MESSAGES);
    const { isModalActive } = useCookieControl();
    const tenantStore = useTenantStore();
    const facts = await useStoreAssuranceFacts();
    const currentYear = shopYear();
    const ways = computed(() =>
      this.hidePayments() ? [] : [...(facts()?.paymentWays ?? []), ...(facts()?.carriers ?? [])],
    );
    const openCookieModal = () => {
      isModalActive.set(true);
    };
    return { siteConfig, localePath, t, tenantStore, currentYear, ways, openCookieModal };
  });
}
