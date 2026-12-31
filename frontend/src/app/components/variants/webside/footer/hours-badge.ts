import { Component } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './hours-badge.i18n';

@Component({
  selector: 'app-webside-footer-hours-badge',
  imports: [UiBadge],
  host: { 'data-host': '' },
  templateUrl: './hours-badge.html',
})
export class WebsideFooterHoursBadge {
  protected readonly i18n = useStoreI18n('components/variants/webside/Footer/HoursBadge', MESSAGES);
  protected readonly businessHours = useBusinessHours();
}
