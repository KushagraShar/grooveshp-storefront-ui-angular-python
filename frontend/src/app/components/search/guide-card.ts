import { Component, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { LinkTo } from '@ui/link/link-to';
import type { BlogPostMeiliSearchResult } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useUrls } from '@app/composables/use-urls';

/**
 * A blog post found by the search page: its picture and its title, one
 * link. The board's category badge is left out — the search payload
 * carries no category.
 */
@Component({
  selector: 'app-search-guide-card',
  imports: [ImgWithFallback, LinkTo],
  host: { 'data-host': '' },
  templateUrl: './guide-card.html',
})
export class SearchGuideCard {
  readonly post = input.required<BlogPostMeiliSearchResult>();

  readonly clicked = output<void>();

  protected readonly localePath = useLocalePath();
  protected readonly urls = useUrls();
  protected readonly coverPosition = useBlogCoverPosition();
}
