import { ChangeDetectionStrategy, Component, ElementRef, computed, input, viewChild } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { UiControlEnd } from '../core/control-end';
import { UiFieldValue } from '../core/field-value';
import { hiddenFormField } from '../core/form-field';
import { UiTextControl } from '../core/text-control';
import type { ModelModifiers } from '../core/text-control';
import { componentTheme, orDefault } from '../core/theme';
import theme from '../theme/input';

/** A one-line text field. */
@Component({
  selector: 'ui-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiControlEnd, UiFieldValue],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <div [attr.data-slot]="rootSlot()" [class]="styles().root({ class: [ui()?.['root'], rootClass()] })">
      <input
        #control
        data-slot="base"
        [attr.id]="field.id()"
        [attr.type]="type()"
        [attr.name]="field.name()"
        [attr.placeholder]="placeholder()"
        [attr.autocomplete]="autocomplete()"
        [class]="styles().base({ class: ui()?.['base'] })"
        [disabled]="field.disabled()"
        [required]="required() ?? false"
        [uiAttrs]="controlAttrs()"
        [uiFieldValue]="modelValue()"
        (input)="onInput($event)"
        (change)="onChange($event)"
        (blur)="onBlur($event)"
        (focus)="field.emitFormFocus()"
      />
      <ng-content />
      <ui-control-end end="leading" [styles]="styles()" [ui]="ui()" [content]="slots()['leading']" [icon]="startIcon()" />
      <ui-control-end end="trailing" [styles]="styles()" [ui]="ui()" [content]="slots()['trailing']" [icon]="endIcon()" />
    </div>
  `,
})
export class UiInput<T = string> extends UiTextControl<T> {
  readonly type = input('text', { transform: orDefault('text') });
  readonly autocomplete = input('off', { transform: orDefault('off') });

  protected readonly control = viewChild<ElementRef<HTMLInputElement>>('control');
  /** The `<input>` itself. */
  readonly inputRef = computed(() => this.control()?.nativeElement);

  protected readonly styles = componentTheme('input', theme, () => ({ ...this.variants(), type: this.type() }));

  protected override modifiers(): ModelModifiers {
    const modifiers = super.modifiers();
    return this.type() === 'number' ? { ...modifiers, number: true } : modifiers;
  }
}

export type InputProps = InputsOf<UiInput<unknown>>;
