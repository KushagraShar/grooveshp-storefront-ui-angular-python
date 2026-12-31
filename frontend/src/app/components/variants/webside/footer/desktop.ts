import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiFooterColumns } from '@ui/footer-columns/footer-columns';
import { UiFooter } from '@ui/footer/footer';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { localizedStoreDescription } from '@shared/utils/store-description';
import { TenantLogo } from '@app/components/tenant/logo';
import { WebsideMerchantIdentity } from '@app/components/variants/webside/merchant-identity';
import { WebsideSocials } from '@app/components/variants/webside/socials';
import { WithdrawalLink } from '@app/components/withdrawal-link';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useFooterLinks } from '@app/composables/use-footer-links';
import { useTenantStore } from '@app/stores/tenant';
import { WebsideFooterHoursBadge } from './hours-badge';
import { WebsideFooterLegal } from './legal';
import { WebsideFooterNewsletter } from './newsletter';

/**
 * webside's desk footer as its design board draws it: the store's logo and
 * line about itself, then the link columns; under them one row with the
 * copyright on the left and the ways to pay, the carriers and the cookie
 * settings on the right (`Footer/Legal`). The seller identity stays, the law
 * wants it on every page; the social links and the opening hours stay too
 * (not on the board: the owner's call). The build version is gone.
 */
@Component({
  selector: 'app-webside-footer-desktop',
  imports: [
    TenantLogo,
    UiAttrs,
    UiContainer,
    UiFooter,
    UiFooterColumns,
    UiIcon,
    UiLink,
    UiSlot,
    WebsideFooterHoursBadge,
    WebsideFooterLegal,
    WebsideFooterNewsletter,
    WebsideMerchantIdentity,
    WebsideSocials,
    WithdrawalLink,
  ],
  host: { 'data-host': '' },
  templateUrl: './desktop.html',
})
export class WebsideFooterDesktop {
  readonly hideIntro = input(false, { transform: booleanAttribute });
  readonly hideNewsletter = input(false, { transform: booleanAttribute });
  readonly hideSocials = input(false, { transform: booleanAttribute });
  readonly hideHours = input(false, { transform: booleanAttribute });
  readonly hidePayments = input(false, { transform: booleanAttribute });
  readonly rootAttrs = input<RootAttrs>();

  protected readonly footerLinks = useFooterLinks();
  protected readonly mark = useBuilderMark();
  private readonly tenantStore = useTenantStore();
  private readonly i18n = useI18n();

  // The store's line about itself in the page's language (as the platform's
  // footer reads it).
  protected readonly storeDescription = computed(() =>
    this.tenantStore.config() ? localizedStoreDescription(this.tenantStore.config()!, this.i18n.locale()) : '',
  );
}
