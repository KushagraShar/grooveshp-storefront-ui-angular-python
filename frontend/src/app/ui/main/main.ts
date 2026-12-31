import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/main';

/** The main part of a page, at least as tall as the screen under the header. */
@Component({
  selector: 'ui-main',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })" [rootAttrs]="rootAttrs()">
      <ng-content />
    </ui-primitive>
  `,
})
export class UiMain {
  readonly as = input('main', { transform: orDefault<ElementTag>('main') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly styles = componentTheme('main', theme);
}
