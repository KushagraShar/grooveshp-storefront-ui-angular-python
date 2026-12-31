import { Component } from '@angular/core';
import { UiIcon } from '@ui/icon/icon';
import { useContactMethods } from '@app/composables/use-contact-methods';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './methods-card.i18n';

/**
 * The other ways to reach the store: its phone, its email, and where its
 * offices are. Every line is the merchant's own data (the published
 * identity and `STORE_OFFICES`); a store that has published none of it
 * renders no card rather than an empty one.
 */
@Component({
  selector: 'app-contact-methods-card',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './methods-card.html',
})
export class ContactMethodsCard {
  protected readonly i18n = useStoreI18n('components/Contact/MethodsCard', MESSAGES);
  protected readonly contactMethods = useContactMethods();
}
