import { Component, computed, input } from '@angular/core';
import { useId } from '@core/id';
import { trustedHtml } from '@core/trusted-html';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { EmbeddedVideo, ProductSafety as ProductSafetyType, SafetyContact } from '@shared/openapi/types.gen';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { resolveTranslated } from '@app/utils/translate';
import { MESSAGES } from './safety.i18n';

/**
 * What Regulation (EU) 2023/988 art. 19 asks an offer made at a distance to
 * show: who makes the product, who answers for it in the Union, and its
 * warnings. All of it is on the page as it loads: the law says clearly and
 * visibly, so none of it sits in a tab or an accordion.
 *
 * One component for every design, painted with tokens; where it sits is each
 * product page's own. The page mounts it only when Django answered something
 * to show (`productSafety` is null otherwise).
 */
@Component({
  selector: 'app-product-safety',
  imports: [LinkTo],
  host: { 'data-host': '' },
  templateUrl: './safety.html',
})
export class ProductSafety {
  readonly safety = input.required<ProductSafetyType>();

  /** The product's `embeddedVideos`: a warning may hold a video. */
  readonly embeddedVideos = input.required<readonly EmbeddedVideo[]>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly trustedHtml = trustedHtml;

  protected readonly i18n = useStoreI18n('components/Product/Safety', MESSAGES);
  private readonly htmlContent = useHtmlContent();
  private readonly tenantStore = useTenantStore();
  protected readonly headingId = useId();

  protected readonly contacts = computed(() =>
    [
      { label: this.i18n.t('manufacturer'), contact: this.safety().manufacturer },
      { label: this.i18n.t('responsible_person'), contact: this.safety().responsiblePerson },
    ].filter((entry): entry is { label: string; contact: SafetyContact } => entry.contact !== null),
  );

  // The warnings in the page's language, else in the store's own: a warning
  // in another language is better than none, and `lang` tells a screen reader.
  protected readonly warnings = computed(() => {
    const found = resolveTranslated(this.safety(), 'safetyInformation', this.i18n.locale(), [
      this.tenantStore.defaultLocale(),
    ]);
    return (
      found && {
        html: this.htmlContent.sanitizeArticle(this.htmlContent.transformImages(found.value), this.embeddedVideos()),
        lang: found.locale === this.i18n.locale() ? undefined : found.locale,
      }
    );
  });
}
