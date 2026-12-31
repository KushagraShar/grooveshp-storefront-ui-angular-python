import { Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './description-panel.i18n';

@Component({
  selector: 'app-webside-product-description-panel',
  host: { 'data-host': '' },
  templateUrl: './description-panel.html',
})
export class WebsideProductDescriptionPanel {
  readonly html = input.required<string | null | undefined>();

  /** The product's `embeddedVideos`. */
  readonly embeddedVideos = input.required<readonly EmbeddedVideo[]>();

  protected readonly trustedHtml = trustedHtml;

  protected readonly i18n = useStoreI18n('components/variants/webside/Product/DescriptionPanel', MESSAGES);
  private readonly htmlContent = useHtmlContent();

  // Shares the blog body's sanitiser: product descriptions are the
  // same admin-authored TinyMCE HTML, and may embed video too.
  protected readonly sanitizedHtml = computed(() =>
    this.htmlContent.sanitizeArticle(this.html(), this.embeddedVideos()),
  );

  protected readonly hasHtml = computed(() => this.sanitizedHtml().trim().length > 0);
}
