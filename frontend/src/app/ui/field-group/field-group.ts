import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, computed, inject, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { FIELD_GROUP } from '../core/field-group';
import type { FieldGroupContext, FieldGroupOrientation } from '../core/field-group';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/field-group';

/** Joins buttons, inputs or badges into one, with corners only at its ends. */
@Component({
  selector: 'ui-field-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs],
  providers: [{ provide: FIELD_GROUP, useExisting: UiFieldGroup }],
  host: { 'data-host': '' },
  template: `
    <div [attr.data-orientation]="orientation()" [class]="classes()" [uiAttrs]="rootAttrs()">
      @if (slotTemplates()?.['default']; as own) {
        <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletInjector]="injector" />
      } @else {
        <ng-content />
      }
    </div>
  `,
})
export class UiFieldGroup implements FieldGroupContext {
  /** The size of every control in it that has none of its own. */
  readonly size = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<FieldGroupOrientation>('horizontal') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** The content of one drawn from code (`UiDynamic`), which has no tags to put it between, by the name `default`. */
  readonly slotTemplates = input<SlotMap>();

  /** A template finds what is provided where it was written: the controls of one handed over are to find this. */
  protected readonly injector = inject(Injector);
  private readonly styles = componentTheme('fieldGroup', theme, () => ({ orientation: this.orientation() }));
  protected readonly classes = computed(() => this.styles().base({ class: [this.ui()?.['base'], this.rootClass()] }));
}
