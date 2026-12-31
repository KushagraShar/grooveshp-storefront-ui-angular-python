import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/dashboard-group';

/** The box in which panels and their sidebars stand side by side. */
@Component({
  selector: 'ui-dashboard-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `<div [class]="classes()" [uiAttrs]="rootAttrs()"><ng-content /></div>`,
})
export class UiDashboardGroup {
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly styles = componentTheme('dashboardGroup', theme, () => ({}));
  protected readonly classes = computed(() => this.styles().base({ class: [this.ui()?.['base'], this.rootClass()] }));
}
