import { Component, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';

@Component({
  selector: 'app-page-section-element-empty-note',
  imports: [UiAttrs, UiIcon],
  host: { 'data-host': '' },
  template: `
    <span
      class="inline-flex items-center gap-2 rounded-md border border-dashed border-accented px-3 py-2 text-sm text-muted"
      [class]="cx(rootClass())"
      [uiAttrs]="rootAttrs()"
    >
      <ui-icon [name]="'i-lucide-pencil'" rootClass="size-4 shrink-0" />
      <ng-content>{{ i18n.t('builder_canvas.empty_element') }}</ng-content>
    </span>
  `,
})
export class PageSectionElementEmptyNote {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useI18n();
}
