import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/scroll-area';

/** A box that scrolls what does not fit in it. */
@Component({
  selector: 'ui-scroll-area',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().root({ class: [ui()?.['root'], rootClass()] })" [rootAttrs]="attrs()">
      <div data-slot="viewport" [class]="styles().viewport({ class: ui()?.['viewport'] })"><ng-content /></div>
    </ui-primitive>
  `,
})
export class UiScrollArea {
  readonly as = input<ElementTag>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly attrs = computed(() => ({ 'data-slot': 'root', 'data-orientation': this.orientation(), ...this.rootAttrs() }));
  protected readonly styles = componentTheme('scrollArea', theme, () => ({ orientation: this.orientation() }));
}
