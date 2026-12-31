import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useLinkTo } from '@app/composables/use-link-to';
import { BAND_ACCENT, bandGroundClass } from '@app/utils/band-ground';

/**
 * The partners and brands a store works with: a small label and the names in
 * italic display type, with a dot BETWEEN names (never after the last).
 *
 * The dot belongs to the item that precedes it and is dropped from the last,
 * so a wrapped line can end on a dot but the list never does.
 */
@Component({
  selector: 'app-page-section-partner-strip',
  imports: [LinkTo, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './partner-strip.html',
})
export class PageSectionPartnerStrip {
  /** The operator's section title; names the band when it has no label. */
  readonly title = input<string>();

  readonly label = input<string>();
  readonly items = input<{ name: string; href?: string; nodeId?: string }[]>();

  /** Left out, the ink band. */
  readonly surface = input<'default' | 'muted' | 'primary'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly BAND_ACCENT = BAND_ACCENT;

  protected readonly mark = useBuilderMark();
  protected readonly linkTo = useLinkTo();
  protected readonly ground = computed(() => bandGroundClass(this.surface() ?? 'ink'));

  /** The accent reads on the page's surfaces and on ink, not on the primary tint. */
  protected readonly labelColour = computed(() => (this.surface() === 'primary' ? '' : 'text-(--ui-secondary-text)'));
}
