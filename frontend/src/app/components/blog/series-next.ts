import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { BlogSeriesPart, BlogSeriesPlace } from '@app/composables/use-blog-post-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './series-next.i18n';

/**
 * Right after the text of a post in a series: a card that leads to the next
 * part. The last part has none, so its page draws no card. One component for
 * every design: it takes the colours around it, and its ground and corners
 * from the page that draws it.
 */
@Component({
  selector: 'app-blog-series-next',
  imports: [LinkTo, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './series-next.html',
})
export class BlogSeriesNext {
  readonly series = input.required<BlogSeriesPlace>();
  readonly next = input.required<BlogSeriesPart>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Blog/SeriesNext', MESSAGES);
}
