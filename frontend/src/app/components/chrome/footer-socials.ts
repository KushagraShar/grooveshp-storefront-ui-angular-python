import { Component } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSocials } from '@app/composables/use-store-socials';
import type { SocialNetwork } from '@app/composables/use-store-socials';
import { MESSAGES } from './footer-socials.i18n';

const ORDER = [
  'facebook',
  'instagram',
  'tiktok',
  'youtube',
  'twitter',
  'pinterest',
  'reddit',
  'discord',
  'linkedin',
] as const satisfies readonly SocialNetwork[];

/**
 * The store's social networks in the footer: a row of round outline
 * icon buttons, the shape of the footer's other controls (the colour-mode
 * select is a pill, the phone's Call and Email are outline buttons).
 * 44px targets on a phone. Renders nothing when the store links none.
 */
@Component({
  selector: 'app-chrome-footer-socials',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './footer-socials.html',
})
export class ChromeFooterSocials {
  protected readonly i18n = useStoreI18n('components/Chrome/FooterSocials', MESSAGES);
  protected readonly storeSocials = useStoreSocials(ORDER);
}
