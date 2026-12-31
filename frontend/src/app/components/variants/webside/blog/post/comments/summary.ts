import { Component, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { orDefault } from '@ui/core/theme';

@Component({
  selector: 'app-webside-blog-post-comments-summary',
  host: { 'data-host': '' },
  template: ` <span>{{ i18n.t('comments.count', { count: commentsCount() }) }}</span> `,
})
export class WebsideBlogPostCommentsSummary {
  readonly commentsCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly maxRate = input<number, number | undefined>(10, { transform: orDefault<number>(10) });

  protected readonly i18n = useI18n();
}
