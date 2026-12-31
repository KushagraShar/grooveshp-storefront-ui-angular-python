import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { BlogSeriesPlace as BlogSeriesPlaceType } from '@app/composables/use-blog-post-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './series-place.i18n';

const LINK = `
  inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4
  hover:no-underline
  focus-visible:outline-2 focus-visible:outline-offset-2
  focus-visible:outline-current
`;

/**
 * Above the text of a post in a series: which part it is and of what, with
 * links to the parts before and after it. One component for every design: it
 * takes the colours around it, and its classes from the page that draws it.
 */
@Component({
  selector: 'app-blog-series-place',
  imports: [LinkTo, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './series-place.html',
})
export class BlogSeriesPlace {
  readonly series = input.required<BlogSeriesPlaceType>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly LINK = LINK;

  protected readonly i18n = useStoreI18n('components/Blog/SeriesPlace', MESSAGES);
}
