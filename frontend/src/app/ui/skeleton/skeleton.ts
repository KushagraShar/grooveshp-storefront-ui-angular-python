import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/skeleton';

/** A pulsing box in the place of something that is still loading. */
@Component({
  selector: 'ui-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })" [rootAttrs]="attrs()">
      <ng-content />
    </ui-primitive>
  `,
})
export class UiSkeleton {
  private readonly locale = useLocale();

  readonly as = input<ElementTag>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly attrs = computed(() => ({
    'aria-busy': 'true', 'aria-label': this.locale.t('skeleton.label'), 'aria-live': 'polite', 'role': 'alert', ...this.rootAttrs(),
  }));
  protected readonly styles = componentTheme('skeleton', theme);
}
