import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';

/**
 * The column every sign-in page is: an optional icon tile, the page's
 * one heading in the display face, a line under it, then the page's own
 * content stacked at the board's 24px rhythm — 440px wide at most.
 *
 * The page heading is the page's `<h1>`; there is no breadcrumb on these
 * pages (the layout's logo and back button are the way out).
 */
@Component({
  selector: 'app-auth-panel',
  imports: [UiAttrs, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './panel.html',
})
export class AuthPanel {
  readonly title = input.required<string>();
  readonly lead = input<string>();

  /** An icon tile above the heading, for the pages that confirm something. */
  readonly icon = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
