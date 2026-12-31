import { booleanAttribute, Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';

/**
 * The body of a blog post, set as the article it is: the display face
 * on the headings, a comfortable measure, images and their captions
 * given room, a quote or call-out drawn as one.
 *
 * Its own prose, not `.article`: that class is the CMS pages' and the
 * webside store's, and a change there reaches both. The rules
 * live here, scoped, and reach the editor's markup through `::ng-deep`.
 *
 * The HTML is the editor's, so it is sanitised here (embedded video
 * kept, see `shared/utils/embeds.ts`) — and it is static, so the
 * component is meant never to be hydrated (`@defer`, `hydrate never`).
 */
@Component({
  selector: 'app-blog-article',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  styleUrl: './article.css',
  template: ` <div class="blog-article" [innerHTML]="trustedHtml(sanitizedHtml())" [uiAttrs]="rootAttrs()"></div> `,
})
export class BlogArticle {
  readonly html = input.required<string>();

  /** What Django knows of the videos in `html` (the record's `embeddedVideos`). */
  readonly embeddedVideos = input.required<readonly EmbeddedVideo[]>();

  /** Open the first FAQ accordion when the store's `blogFaqFirstOpen` preference is on. */
  readonly openFirstFaq = input(false, { transform: booleanAttribute });

  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;

  private readonly htmlContent = useHtmlContent();
  protected readonly sanitizedHtml = computed(() =>
    this.htmlContent.sanitizeArticle(this.html(), this.embeddedVideos(), { openFirstFaq: this.openFirstFaq() }),
  );
}
