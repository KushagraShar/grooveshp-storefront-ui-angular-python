import { booleanAttribute, Component, input } from '@angular/core';
import { Hydrated } from '@core/hydrated';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { MobileOrTabletOnly } from '@app/components/mobile-or-tablet-only';
import { WebsideFooterDesktop } from '@app/components/variants/webside/footer/desktop';
import { WebsideFooterMobile } from '@app/components/variants/webside/footer/mobile';
import { WebsideFooterNewsletter } from '@app/components/variants/webside/footer/newsletter';
import { WebsideSocials } from '@app/components/variants/webside/socials';
import { useDevice } from '@app/composables/use-device';
import { useLocaleKeyUntilHydrated } from '@app/composables/use-locale-key-until-hydrated';

/** webside's footer, by device. The parts a store leaves out are its settings (`footer_menu`); the seller's identity, the withdrawal link and `Footer/Legal`'s consent settings are none. */
@Component({
  selector: 'app-webside-chrome-footer',
  imports: [
    Hydrated,
    MobileOrTabletOnly,
    UiSlot,
    WebsideFooterDesktop,
    WebsideFooterMobile,
    WebsideFooterNewsletter,
    WebsideSocials,
  ],
  host: { 'data-host': '' },
  templateUrl: './footer.html',
})
export class WebsideChromeFooter {
  readonly hideIntro = input(false, { transform: booleanAttribute });
  readonly hideNewsletter = input(false, { transform: booleanAttribute });
  readonly hideSocials = input(false, { transform: booleanAttribute });
  readonly hideHours = input(false, { transform: booleanAttribute });
  readonly hidePayments = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly device = useDevice();
  protected readonly newsletterKey = useLocaleKeyUntilHydrated();
  // The phone's footer or the desk's: a device draws one of them.
  protected readonly footerKey = useLocaleKeyUntilHydrated();
}
