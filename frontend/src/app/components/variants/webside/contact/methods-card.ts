import { Component } from '@angular/core';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { useContactMethods } from '@app/composables/use-contact-methods';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './methods-card.i18n';

/**
 * The other ways to reach the store, beside webside's contact form: its
 * phone, its email and where its offices are, in the form's own `ui-card`.
 * Every line is the merchant's own data (the published identity and
 * `STORE_OFFICES`); a store that has published none of it renders no card
 * rather than an empty one.
 */
@Component({
  selector: 'app-webside-contact-methods-card',
  imports: [UiCard, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './methods-card.html',
})
export class WebsideContactMethodsCard {
  protected readonly i18n = useStoreI18n('components/variants/webside/Contact/MethodsCard', MESSAGES);
  protected readonly contactMethods = useContactMethods();
}
