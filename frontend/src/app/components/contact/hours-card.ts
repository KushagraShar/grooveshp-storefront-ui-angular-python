import { Component } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { useOpeningHoursRows } from '@app/composables/use-opening-hours-rows';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './hours-card.i18n';

/**
 * The week's opening hours as a card beside the contact form: today in
 * bold, an "Open now" badge, a closed day said as closed. The schedule
 * is the `BUSINESS_HOURS` setting; a store without one renders nothing.
 * Today's mark and the badge depend on the clock, so they appear once the
 * page is mounted; the server HTML carries the table alone.
 *
 * (`PageSection/BusinessHours` is the page builder's full-width band of
 * the same data; this is the contact page's own, smaller card.)
 */
@Component({
  selector: 'app-contact-hours-card',
  imports: [UiBadge],
  host: { 'data-host': '' },
  templateUrl: './hours-card.html',
})
export class ContactHoursCard {
  protected readonly i18n = useStoreI18n('components/Contact/HoursCard', MESSAGES);
  protected readonly openingHoursRows = useOpeningHoursRows((day) => this.i18n.t(`days.${day}`));
}
