import { Component, computed, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { WEEK_DAY_KEYS } from '@shared/utils/business-hours';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { PageSectionBand } from './band';
import { MESSAGES } from './business-hours.i18n';

/**
 * The week's opening hours, with today marked and an open/closed badge.
 *
 * The schedule is the `BUSINESS_HOURS` merchant setting, so the section
 * carries no props of its own beyond where it sits on the page. Today's
 * row and the badge depend on the clock, so they appear once the page is
 * mounted; the server HTML carries the table alone.
 */
@Component({
  selector: 'app-page-section-business-hours',
  imports: [PageSectionBand, UiBadge, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './business-hours.html',
})
export class PageSectionBusinessHours {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  readonly surface = input<'default' | 'muted'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/PageSection/BusinessHours', MESSAGES);
  protected readonly mark = useBuilderMark();
  protected readonly businessHours = useBusinessHours();

  protected readonly rows = computed(() => {
    if (!this.businessHours.schedule()) return [];
    return WEEK_DAY_KEYS.map((day) => ({
      day,
      label: this.i18n.t(`days.${day}`),
      entry: this.businessHours.schedule()?.[day] ?? null,
      isToday: day === this.businessHours.today(),
    }));
  });
}
