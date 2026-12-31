import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';

/**
 * The words of a card's title. With somewhere to go they are the card's one
 * link, whose area is the whole card: it lies over all the card holds,
 * positioned or not (`ui-alert` is), so the card is `relative isolate`. A
 * control in the card stands above it (`PageSection/CardElements`), beside the
 * link and never inside it. The focus line is drawn inside the card: a framed
 * grid and a phone's swipe row clip what is outside one. A class on it, such as
 * the card's corners for the focus line, is the link's.
 */
@Component({
  selector: 'app-page-section-card-title',
  imports: [LinkTo, UiAttrs],
  host: { 'data-host': '' },
  template: `
    @if (to()) {
      <a
        [uiLinkTo]="to()!"
        class="after:absolute after:inset-0 after:z-1 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-4"
        [class]="cx(rootClass())"
        [uiAttrs]="rootAttrs()"
        >{{ title() }}</a
      >
    } @else {
      {{ title() }}
    }
  `,
})
export class PageSectionCardTitle {
  readonly title = input.required<string>();

  /** The address, as `useLinkTo` gives it. */
  readonly to = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
