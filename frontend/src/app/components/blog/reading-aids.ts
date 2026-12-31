import { Component, computed, input, signal, ViewEncapsulation } from '@angular/core';
import { usePreferredReducedMotion, useWindowScroll, useWindowSize } from '@core/browser';
import { useMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { useAccessibilityPreferences } from '@app/composables/use-accessibility-preferences';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reading-aids.i18n';

/**
 * The reading aids of a long post: a bar at the top edge that fills as the
 * article is read, and a button back to the top after the first screen.
 * Drawn by every design's post page, inside the element that holds the
 * article's text and is marked `data-reading-body`, and only for a store with
 * the `blogReadingAids` preference.
 *
 * The bar is CSS alone, a view timeline of that element; a browser without
 * one, and a reader who asks for less motion, gets no bar.
 */
@Component({
  selector: 'app-blog-reading-aids',
  imports: [UiButton],
  host: { 'data-host': '' },
  encapsulation: ViewEncapsulation.None,
  styleUrl: './reading-aids.css',
  templateUrl: './reading-aids.html',
})
export class BlogReadingAids {
  /** The post's heading, where the keyboard focus goes. It takes focus (`tabindex="-1"`). */
  readonly title = input.required<HTMLElement | null | undefined>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Blog/ReadingAids', MESSAGES);
  private readonly windowScroll = useWindowScroll();
  private readonly windowSize = useWindowSize();
  private readonly systemMotion = usePreferredReducedMotion();
  private readonly accessibilityPreferences = useAccessibilityPreferences();

  // Kept while it has the focus: a button that hides would drop it.
  protected readonly focused = signal(false);

  protected readonly shown = computed(() => this.focused() || this.windowScroll.y() > this.windowSize.height());

  protected toTop() {
    const still = this.systemMotion() === 'reduce' || this.accessibilityPreferences.preferences().motion;
    window.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' });
    this.focused.set(false);
    this.title()?.focus({ preventScroll: true });
  }
}
