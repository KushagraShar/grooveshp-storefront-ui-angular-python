import { Component, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';

/**
 * The badge a reader chose to show beside their name, on the comment card of
 * every design. `name` is the store's own word for it: text, never HTML.
 */
@Component({
  selector: 'app-blog-post-comments-reading-badge',
  imports: [UiBadge],
  host: { 'data-host': '' },
  templateUrl: './reading-badge.html',
})
export class BlogPostCommentsReadingBadge {
  readonly name = input.required<string>();
}
