import { Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';

/**
 * The HTML of a blog post. It is static and answers to nothing, so it is
 * made to be hydrated late or never:
 *
 * ```html
 * @defer (on immediate; hydrate never) { <app-blog-content [html]="transformedHtml()" /> }
 * ```
 */
@Component({
  selector: 'app-blog-content',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: ` <div class="article" [innerHTML]="trustedHtml(sanitizedHtml())" [uiAttrs]="rootAttrs()"></div> `,
})
export class BlogContent {
  /** The transformed HTML content to render */
  readonly html = input.required<string>();

  /** What Django knows of the videos in `html` (the record's `embeddedVideos`). */
  readonly embeddedVideos = input.required<readonly EmbeddedVideo[]>();

  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;

  private readonly htmlContent = useHtmlContent();

  // ``sanitizeRichHtml``, not a bare ``DOMPurify.sanitize``: the bare
  // call drops embedded video, because ``iframe`` is not in
  // DOMPurify's default allow-list. See shared/utils/embeds.ts.
  protected readonly sanitizedHtml = computed(() =>
    this.htmlContent.sanitizeArticle(this.html(), this.embeddedVideos()),
  );
}
