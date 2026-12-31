import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiSeparator } from '@ui/separator/separator';
import { PageSectionBand } from './band';

/**
 * A rule between two bands.
 *
 * `padding="none"` because the bands on either side already own their
 * vertical rhythm; a divider that added its own would read as a gap
 * rather than a join.
 */
@Component({
  selector: 'app-page-section-divider',
  imports: [PageSectionBand, UiSeparator, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './divider.html',
})
export class PageSectionDivider {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  readonly variant = input<'line' | 'thread'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
