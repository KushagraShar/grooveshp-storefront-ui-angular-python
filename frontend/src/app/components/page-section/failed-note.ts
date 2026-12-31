import { Component, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-page-section-failed-note',
  imports: [UiAlert],
  host: { 'data-host': '' },
  template: `
    <ui-alert
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      [title]="i18n.t('builder_canvas.section_failed.title')"
      [description]="i18n.t('builder_canvas.section_failed.description')"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
    />
  `,
})
export class PageSectionFailedNote {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useI18n();
}
