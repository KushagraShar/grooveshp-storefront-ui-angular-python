import { booleanAttribute, Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';

/**
 * BlogContent - A wrapper component for blog post HTML content
 *
 * Meant for a `@defer (…; hydrate never)` block: blog content is static HTML
 * that needs no script in the browser.
 */
@Component({
  selector: 'app-webside-blog-content',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div
      class="article"
      [class]="cx(rootClass())"
      [innerHTML]="trustedHtml(sanitizedHtml())"
      [uiAttrs]="rootAttrs()"
    ></div>
  `,
})
export class WebsideBlogContent {
  /** The transformed HTML content to render */
  readonly html = input.required<string>();

  /** What Django knows of the videos in `html` (the record's `embeddedVideos`). */
  readonly embeddedVideos = input.required<readonly EmbeddedVideo[]>();

  /** Open the first FAQ accordion when the store's `blogFaqFirstOpen` preference is on. */
  readonly openFirstFaq = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly trustedHtml = trustedHtml;

  private readonly htmlContent = useHtmlContent();

  // ``sanitizeRichHtml``, not a bare ``DOMPurify.sanitize``: the bare
  // call drops embedded video, because ``iframe`` is not in
  // DOMPurify's default allow-list. See shared/utils/embeds.ts.
  protected readonly sanitizedHtml = computed(() =>
    this.htmlContent.sanitizeArticle(this.html(), this.embeddedVideos(), { openFirstFaq: this.openFirstFaq() }),
  );
}
