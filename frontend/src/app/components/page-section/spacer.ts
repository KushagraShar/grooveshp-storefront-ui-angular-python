import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-page-section-spacer',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: ` <div [class]="cx(heightClass(), rootClass())" aria-hidden="true" [uiAttrs]="rootAttrs()"></div> `,
})
export class PageSectionSpacer {
  readonly title = input<string>();
  readonly height = input<'sm' | 'md' | 'lg' | 'xl'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly heightClass = computed(() => {
    const map: Record<string, string> = {
      sm: 'h-4',
      md: 'h-8',
      lg: 'h-12',
      xl: 'h-16',
    };
    return map[this.height() ?? 'md'];
  });
}
