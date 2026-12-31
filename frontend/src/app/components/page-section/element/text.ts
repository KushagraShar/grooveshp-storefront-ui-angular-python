import { Component, computed, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useSectionVideos } from '@app/composables/use-section-videos';
import { styleClasses } from '@app/utils/ui-element';
import type { UiPart } from '@app/utils/ui-element';

/** The `text` element: prose among other elements, on the terms of the `rich_text` section (`PageSection/RichText` says why it is sanitised here too). */
@Component({
  selector: 'app-page-section-element-text',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `
    @if (html()) {
      <div
        [uiAttrs]="mark(part())"
        [class]="cx('article w-full max-w-none', styleClasses(part()?.style)?.root, rootClass())"
        [innerHTML]="trustedHtml(html())"
        [uiAttrs]="rootAttrs()"
      ></div>
    }
  `,
})
export class PageSectionElementText {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly styleClasses = styleClasses;
  protected readonly cx = cx;
  protected readonly trustedHtml = trustedHtml;

  private readonly htmlContent = useHtmlContent();
  private readonly sectionVideos = useSectionVideos();
  protected readonly mark = useBuilderMark();
  protected readonly html = computed(() =>
    this.htmlContent.sanitizeArticle(this.part()?.content as string | undefined, this.sectionVideos()),
  );
}
