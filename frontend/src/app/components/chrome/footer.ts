import { booleanAttribute, Component, computed, input } from '@angular/core';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiColorModeSelect } from '@ui/color-mode-select/color-mode-select';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFooterColumns } from '@ui/footer-columns/footer-columns';
import type { FooterColumn } from '@ui/footer-columns/footer-columns';
import { UiFooter } from '@ui/footer/footer';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { UiSeparator } from '@ui/separator/separator';
import { shopYear } from '@shared/utils/shop-day';
import { localizedStoreDescription } from '@shared/utils/store-description';
import { Anchor } from '@app/components/anchor';
import { FooterHoursBadge } from '@app/components/footer/hours-badge';
import { LanguageSwitcher } from '@app/components/language/switcher';
import { MerchantIdentity } from '@app/components/merchant-identity';
import { TenantLogo } from '@app/components/tenant/logo';
import { WithdrawalLink } from '@app/components/withdrawal-link';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useFooterNavigation } from '@app/composables/use-footer-navigation';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useNavigation } from '@app/composables/use-navigation';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePayWays } from '@app/composables/use-store-pay-ways';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useTenantStore } from '@app/stores/tenant';
import { acceptedPayments } from '@app/utils/accepted-payments';
import { footerDockClearance } from '@app/utils/footer-dock-clearance';
import { ChromeFooterMarks } from './footer-marks';
import { ChromeFooterNewsletter } from './footer-newsletter';
import { ChromeFooterSocials } from './footer-socials';
import { MESSAGES } from './footer.i18n';

const COLUMN_UI = {
  label: 'text-xs font-bold tracking-wider text-muted uppercase',
  list: `
    mt-3 space-y-3
    max-sm:space-y-0
  `,
  link: `
    text-[0.9375rem] font-semibold text-default
    hover:text-highlighted
    max-sm:flex max-sm:min-h-11 max-sm:items-center
    lg:font-medium
  `,
};

/**
 * The storefront footer — light and editorial.
 *
 * Desk: the store (logo, its line, whether it is open, phone and email,
 * its social networks) beside the newsletter card; then the Shop and Help columns beside the
 * ways to pay; then a bottom bar with the company and legal links in one
 * row, the seller's legal identity and the language and colour-mode
 * controls.
 *
 * Phone: the newsletter card, Shop and Help as a two-column grid, the
 * company and legal links folded into one row, call and email buttons,
 * the social networks, the opening state, the ways to pay, the legal identity and the
 * controls. The footer keeps clear of the floating tab bar by its own
 * bottom padding.
 *
 * Which links go where is `useFooterNavigation`; which parts the store leaves
 * out are its settings (`footer_menu`). What the law wants on every page is
 * none of them: the seller's identity, phone and email, the withdrawal link,
 * the legal texts and the consent settings. Store-level data only,
 * so the footer renders identically for every visitor and stays inside
 * the cached anonymous page; the per-visitor controls — colour mode and
 * cookie settings — render on the client only.
 */
@Component({
  selector: 'app-chrome-footer',
  imports: [
    Anchor,
    ChromeFooterMarks,
    ChromeFooterNewsletter,
    ChromeFooterSocials,
    FooterHoursBadge,
    LanguageSwitcher,
    MerchantIdentity,
    TenantLogo,
    UiAttrs,
    UiBadge,
    UiButton,
    UiCollapsible,
    UiColorModeSelect,
    UiContainer,
    UiDynamic,
    UiFooter,
    UiFooterColumns,
    UiIcon,
    UiSeparator,
    UiSlot,
    WithdrawalLink,
  ],
  host: { 'data-host': '' },
  templateUrl: './footer.html',
})
export class ChromeFooter {
  readonly hideIntro = input(false, { transform: booleanAttribute });
  readonly hideNewsletter = input(false, { transform: booleanAttribute });
  readonly hideSocials = input(false, { transform: booleanAttribute });
  readonly hideHours = input(false, { transform: booleanAttribute });
  readonly hidePayments = input(false, { transform: booleanAttribute });
  readonly hideLanguages = input(false, { transform: booleanAttribute });
  readonly hideColorMode = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiLink = UiLink;
  protected readonly footerDockClearance = footerDockClearance;
  protected readonly cx = cx;

  protected readonly mounted = useMounted();

  protected readonly COLUMN_UI = COLUMN_UI;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/Chrome/Footer', MESSAGES);
    const tenantStore = useTenantStore();
    // Resolved here, not in the tenant store: that store is created before the
    // route's locale is applied, so a locale read there renders the default
    // locale's line on every page.
    const storeDescription = computed(() =>
      tenantStore.config() ? localizedStoreDescription(tenantStore.config()!, locale()) : '',
    );
    const { primary, secondary } = useFooterNavigation();
    /** Whether the store's own sections stand under the footer: they end the page then. */
    const { header, footer } = useNavigation().regions;
    const footerBelow = footer.below;
    /** What the header leaves out has its one place on a desktop here, whatever the footer's own settings say: a shopper always has a way to it. */
    const showsLanguages = computed(() => !this.hideLanguages() || header.settings().hideLanguages === true);
    const showsColorMode = computed(() => !this.hideColorMode() || header.settings().hideColorMode === true);
    const mark = useBuilderMark();
    const onCanvas = useBuilderSurface() === 'canvas';
    const { identity } = useMerchantIdentity();
    const { isModalActive } = useCookieControl();
    const { getPaymentMethodName } = usePaymentMethod();
    const mobileBottomNavEnabled = useStorePreference('mobileBottomNav');
    const cartEnabled = useStoreFeature('cart');
    const giftCardsEnabled = useStoreFeature('giftCards');
    /**
     * The payment marks are the store's active pay ways, so the footer can
     * only promise what checkout offers. The list is a cached, per-tenant
     * route (`backend/app/api/pay_way.py`), read once per server render. A store
     * without the cart has no checkout: it asks for no pay ways and names no
     * way to pay or carrier.
     *
     * Named the way checkout names them, each way once (`acceptedPayments`,
     * which the cart page and the checkout's first step list too).
     */
    const { data: payWays } = await useStorePayWays();
    const paymentMarks = computed(() => {
      if (!cartEnabled()) return [];
      return acceptedPayments(
        payWays()?.results ?? [],
        getPaymentMethodName,
        giftCardsEnabled() ? t('gift_card') : null,
      );
    });
    const carrierMarks = computed(() =>
      cartEnabled() ? tenantStore.shippingCarriers().map((carrier) => carrier.name) : [],
    );
    const primaryColumns = computed<FooterColumn[]>(() =>
      primary().map((column) => ({
        label: column.label,
        children: column.children.map((link) => ({
          ...mark(link),
          label: link.label,
          to: link.to,
          icon: link.icon,
          target: link.to.startsWith('http') ? '_blank' : undefined,
        })),
      })),
    );
    /**
     * The mark of each column's heading, which `ui-footer-columns` draws from the column given it and hands back to its
     * `column-label` slot.
     */
    const columnMarks = computed(
      () => new Map(primaryColumns().map((column, index) => [column, mark(primary()[index])])),
    );
    /** The column of the first two that the store chose for its legal details, else -1: they stay in the bottom bar. */
    const identityColumn = computed(() => primary().findIndex((column) => column.showsMerchantIdentity));
    const currentYear = shopYear();
    const storeName = computed(() => tenantStore.storeName() || '');
    return {
      t,
      tenantStore,
      storeDescription,
      secondary,
      footerBelow,
      showsLanguages,
      showsColorMode,
      mark,
      onCanvas,
      identity,
      isModalActive,
      mobileBottomNavEnabled,
      paymentMarks,
      carrierMarks,
      primaryColumns,
      columnMarks,
      identityColumn,
      currentYear,
      storeName,
    };
  });
}
