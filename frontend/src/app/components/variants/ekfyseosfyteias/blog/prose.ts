import { booleanAttribute, Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';

@Component({
  selector: 'app-variants-ekfyseosfyteias-blog-prose',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  styleUrl: './prose.css',
  template: ` <div class="fy-prose" [innerHTML]="trustedHtml(sanitizedHtml())" [uiAttrs]="rootAttrs()"></div> `,
})
export class VariantsEkfyseosfyteiasBlogProse {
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
