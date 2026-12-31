import { Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useSectionVideos } from '@app/composables/use-section-videos';
import { PageSectionBand } from './band';

/**
 * Admin-authored prose, on a band of its own.
 *
 * The HTML is sanitised before it reaches the DOM. It is the `rich_text`
 * CMS section, so it is authored by a store operator rather than a
 * shopper — but "authored by an operator" is not "safe to inject": a
 * compromised or careless staff account, or any future path that lets
 * less-trusted input reach a page section, would land straight in the
 * DOM. Sanitising here also gives CMS sections video embeds on the same
 * terms as blog posts.
 */
@Component({
  selector: 'app-page-section-rich-text',
  imports: [PageSectionBand, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './rich-text.html',
})
export class PageSectionRichText {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  readonly content = input<string>();
  readonly surface = input<'default' | 'muted'>();

  /** `narrow`: a column in the middle of the page, for lines of a length to read. */
  readonly width = input<'narrow'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;

  private readonly htmlContent = useHtmlContent();
  private readonly sectionVideos = useSectionVideos();
  protected readonly sanitizedContent = computed(() =>
    this.htmlContent.sanitizeArticle(this.content(), this.sectionVideos()),
  );
}
