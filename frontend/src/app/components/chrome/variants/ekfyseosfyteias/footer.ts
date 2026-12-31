import { booleanAttribute, Component, computed, input, ViewEncapsulation } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { groupBusinessHours } from '@shared/utils/business-hours';
import { shopYear } from '@shared/utils/shop-day';
import { ChromeFundingBanner } from '@app/components/chrome/funding-banner';
import { MerchantIdentity } from '@app/components/merchant-identity';
import { TenantLogo } from '@app/components/tenant/logo';
import { WithdrawalLink } from '@app/components/withdrawal-link';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useFooterNavigation } from '@app/composables/use-footer-navigation';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreOffices } from '@app/composables/use-store-offices';
import { useStoreSocials } from '@app/composables/use-store-socials';
import type { SocialNetwork } from '@app/composables/use-store-socials';
import { useTenantBranding } from '@app/composables/use-tenant-branding';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './footer.i18n';

/** The store's networks in the artboard's order (`useStoreSocials`). */
const SOCIALS_ORDER = [
  'facebook',
  'instagram',
  'youtube',
  'tiktok',
  'pinterest',
  'linkedin',
  'reddit',
  'discord',
  'twitter',
] as const satisfies readonly SocialNetwork[];

/**
 * «Εκ φύσεως Φυτειάς» footer, built to the `Footer` artboard: an ink band
 * with the seal beside an italic invitation and one apricot phone button,
 * a dashed rule, four columns, the ΕΣΠΑ banner in a white box, and the
 * legal line.
 *
 * Every column is data the platform already holds, and a column with
 * nothing to show is left out rather than printed empty:
 * - Διεύθυνση: the public offices (`STORE_OFFICES`, `useStoreOffices`).
 * - Επικοινωνία: the published `INVOICE_SELLER_PHONE` and
 *   `INVOICE_SELLER_EMAIL` (`useMerchantIdentity`).
 * - Ωράριο: `BUSINESS_HOURS`, consecutive days with the same hours run
 *   together, then the tenant's social links (`socials*` on the tenant).
 * - Ο ιστότοπος: the footer navigation (`useFooterNavigation`) — the
 *   store's builder `group:footer` menu when it has one.
 * The legal line is the merchant identity (`MerchantIdentity`: ΓΕΜΗ and
 * ΑΦΜ, which N. 4919/2022 art. 22 wants on the e-shop) and the
 * navigation's legal links.
 *
 * The ΕΣΠΑ banner is the same `FUNDING_BANNER` setting as the strip above
 * the header, in its framed form. The logo is capped like the header's
 * (`clamp(40px, 6vw, 72px)` against a banner up to 760px wide): the EU
 * emblem may not be smaller than any other logo on the page.
 *
 * The parts a store leaves out are its settings (`footer_menu`); the phone, the
 * email, the legal line and the ΕΣΠΑ banner are none.
 *
 * Colours are the `--fy-*` roles only.
 */
@Component({
  selector: 'app-chrome-variants-ekfyseosfyteias-footer',
  imports: [ChromeFundingBanner, LinkTo, MerchantIdentity, TenantLogo, UiAttrs, UiIcon, WithdrawalLink],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './footer.html',
})
export class ChromeVariantsEkfyseosfyteiasFooter {
  readonly hideIntro = input(false, { transform: booleanAttribute });
  readonly hideSocials = input(false, { transform: booleanAttribute });
  readonly hideHours = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Chrome/variants/ekfyseosfyteias/Footer', MESSAGES);
  protected readonly tenantStore = useTenantStore();
  private readonly merchantIdentity = useMerchantIdentity();
  protected readonly storeOffices = useStoreOffices();
  protected readonly businessHours = useBusinessHours();
  protected readonly footerNavigation = useFooterNavigation();
  protected readonly mark = useBuilderMark();
  protected readonly tenantBranding = useTenantBranding();
  protected readonly cookieControl = useCookieControl();
  protected readonly storeSocials = useStoreSocials(SOCIALS_ORDER);
  protected readonly year = shopYear();
  protected readonly phone = computed(() => this.merchantIdentity.identity()?.phone?.trim() ?? '');
  protected readonly email = computed(() => this.merchantIdentity.identity()?.email?.trim() ?? '');
  protected readonly telHref = computed(() => `tel:${this.phone().replace(/\s+/g, '')}`);

  protected readonly hours = computed(() =>
    this.businessHours.schedule()
      ? groupBusinessHours(this.businessHours.schedule()!).map((group) => ({
          key: group.from,
          days:
            group.from === group.to
              ? this.i18n.t(`days.${group.from}`)
              : `${this.i18n.t(`days.${group.from}`)} – ${this.i18n.t(`days.${group.to}`)}`,
          entry: group.entry,
        }))
      : [],
  );

  protected readonly pages = computed(() => this.footerNavigation.primary().flatMap((column) => column.children));

  /** Whether the store chose one of the links' columns for its legal details; else they are in the legal line. */
  protected readonly identityUnderPages = computed(() =>
    this.footerNavigation.primary().some((column) => column.showsMerchantIdentity),
  );
}
