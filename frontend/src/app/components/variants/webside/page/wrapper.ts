import { Component, input } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-webside-page-wrapper',
  imports: [UiContainer],
  host: { 'data-host': '' },
  template: `
    <ui-container [rootClass]="cx('relative mt-2 mb-6 md:mt-4 md:mb-12', rootClass())" [rootAttrs]="rootAttrs()">
      <ng-content />
    </ui-container>
  `,
})
export class WebsidePageWrapper {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
