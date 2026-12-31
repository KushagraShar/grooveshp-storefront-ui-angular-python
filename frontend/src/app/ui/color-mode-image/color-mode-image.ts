import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import type { ClassValue } from '../core/tv';
import { UiImage } from '../image/image';

/** A picture for light pages and one for dark ones. Both are in the page, so the right one shows from the start. */
@Component({
  selector: 'ui-color-mode-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: `
    <ng-container [uiDynamic]="Image" [uiDynamicProps]="{ src: light(), ...rootAttrs(), class: ['dark:hidden', rootClass()] }" />
    <ng-container [uiDynamic]="Image" [uiDynamicProps]="{ src: dark(), ...rootAttrs(), class: ['hidden dark:block', rootClass()] }" />
  `,
})
export class UiColorModeImage {
  protected readonly Image = UiImage;

  readonly light = input.required<string>();
  readonly dark = input.required<string>();
  readonly rootClass = input<ClassValue>();
  /** For both pictures: inputs of the image component (`width`, `sizes`, `provider`) and attributes. */
  readonly rootAttrs = input<RootAttrs>();
}
