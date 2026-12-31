import { Component } from '@angular/core';
import { cx } from '@ui/core/tv';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './hours-badge.i18n';

/**
 * Whether the store is open right now — "Open now · until 20:00" — in
 * the footer. Green when open, muted when closed; the words say which,
 * so the colour is never the only signal. The state depends on the clock,
 * so the line stays empty (its height reserved) until the page is mounted.
 */
@Component({
  selector: 'app-footer-hours-badge',
  host: { 'data-host': '' },
  templateUrl: './hours-badge.html',
})
export class FooterHoursBadge {
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Footer/HoursBadge', MESSAGES);
  protected readonly businessHours = useBusinessHours();
}
