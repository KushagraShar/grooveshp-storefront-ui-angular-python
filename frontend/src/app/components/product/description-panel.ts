import { Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './description-panel.i18n';

@Component({
  selector: 'app-product-description-panel',
  host: { 'data-host': '' },
  template: `
    @if (hasHtml()) {
      <div class="article max-w-none min-w-0 text-[1.0625rem]/[1.65]" [innerHTML]="trustedHtml(sanitizedHtml())"></div>
    } @else {
      <p class="text-muted">{{ i18n.t('no_description_available') }}</p>
    }
  `,
})
export class ProductDescriptionPanel {
  readonly html = input.required<string | null | undefined>();

  /** The product's `embeddedVideos`. */
  readonly embeddedVideos = input.required<readonly EmbeddedVideo[]>();

  protected readonly trustedHtml = trustedHtml;

  protected readonly i18n = useStoreI18n('components/Product/DescriptionPanel', MESSAGES);
  private readonly htmlContent = useHtmlContent();

  // Shares the blog body's sanitiser: product descriptions are the
  // same admin-authored TinyMCE HTML, and may embed video too.
  protected readonly sanitizedHtml = computed(() =>
    this.htmlContent.sanitizeArticle(this.html(), this.embeddedVideos()),
  );

  protected readonly hasHtml = computed(() => this.sanitizedHtml().trim().length > 0);
}
