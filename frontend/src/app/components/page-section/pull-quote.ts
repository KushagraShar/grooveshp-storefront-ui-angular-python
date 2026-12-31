import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { BAND_ACCENT, bandGroundClass } from '@app/utils/band-ground';

/**
 * A stated principle in large type: three dots, the lead-in text, the quote in
 * italic display type between the page language's quotation marks, and who
 * said it. It is not a customer's testimonial (`PageSection/Testimonials`).
 *
 * The dots are an ornament and carry no meaning, so they are hidden from
 * assistive technology. The section row's `title` is an admin label, not
 * copy, so it is not allowed to fall through onto the band as a tooltip.
 */
@Component({
  selector: 'app-page-section-pull-quote',
  host: { 'data-host': '' },
  templateUrl: './pull-quote.html',
})
export class PageSectionPullQuote {
  readonly quote = input<string>();
  readonly text = input<string>();
  readonly attribution = input<string>();

  /** Left out, the ink band. */
  readonly surface = input<'default' | 'muted' | 'primary'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly BAND_ACCENT = BAND_ACCENT;
  protected readonly countTo = countTo;

  protected readonly mark = useBuilderMark();
  protected readonly ground = computed(() => bandGroundClass(this.surface() ?? 'ink'));
}
