import { Component, computed, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { usePageContents } from '@app/composables/use-page-contents';
import type { UiPart } from '@app/utils/ui-element';

/** The `page_contents` element: a link to each section of the page that has a heading (`usePageContents`). */
@Component({
  selector: 'app-page-section-element-page-contents',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './page-contents.html',
})
export class PageSectionElementPageContents {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  protected readonly entries = usePageContents();
  protected readonly title = computed(
    () => (this.part()?.title as string | undefined) || this.i18n.t('elements.page_contents'),
  );
}
