import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

/** The small line above a heading in the magazine look: capitals set wide, in the colour of the text around it. */
@Component({
  selector: 'app-page-section-eyebrow',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `
    <p class="text-[13px] font-bold tracking-[0.16em] uppercase" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      {{ text() }}
    </p>
  `,
})
export class PageSectionEyebrow {
  readonly text = input.required<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
