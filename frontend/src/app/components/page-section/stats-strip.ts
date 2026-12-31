import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { PageSectionBand } from './band';

/**
 * The proof row — "2.500+ παραγγελίες", "4.8/5": big figures read
 * left to right, each over its label, ruled off from the next on a
 * desk.
 *
 * `hero_banner` carries the same `stats` shape inline; this is the band
 * for a page whose hero is a photo or a carousel and has nowhere to put
 * them.
 */
@Component({
  selector: 'app-page-section-stats-strip',
  imports: [PageSectionBand, UiAttrs, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './stats-strip.html',
})
export class PageSectionStatsStrip {
  readonly items = input<Array<{ value: string; label: string; nodeId?: string }>>();
  readonly surface = input<'default' | 'muted'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
  protected readonly entries = computed(() => this.items() ?? []);
}
