import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/blog-posts';

/** Posts in a grid, or one under another. */
@Component({
  selector: 'ui-blog-posts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })" [rootAttrs]="attrs()">
      <ng-content />
    </ui-primitive>
  `,
})
export class UiBlogPosts {
  readonly as = input<ElementTag>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), ...this.rootAttrs() }));
  protected readonly styles = componentTheme('blogPosts', theme, () => ({ orientation: this.orientation() }));
}
