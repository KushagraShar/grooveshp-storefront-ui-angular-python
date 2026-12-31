import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BlogPostLevelEnum } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './level.i18n';

/**
 * How hard a post is to follow, in words, on the post and on its cards in
 * every design. Text alone: the place that draws it gives it its look, and
 * draws nothing for a post without a level.
 */
@Component({
  selector: 'app-blog-level',
  host: { 'data-host': '' },
  templateUrl: './level.html',
})
export class BlogLevel {
  readonly level = input.required<BlogPostLevelEnum>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Blog/Level', MESSAGES);
}
