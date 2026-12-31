import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, viewChild } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { UiControlEnd } from '../core/control-end';
import { UiFieldValue } from '../core/field-value';
import { hiddenFormField } from '../core/form-field';
import { UiTextControl } from '../core/text-control';
import { componentTheme, orDefault } from '../core/theme';
import theme from '../theme/textarea';

/** A text field of several lines, which grows with its text when `autoresize` is set. */
@Component({
  selector: 'ui-textarea',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiControlEnd, UiFieldValue],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <div [attr.data-slot]="rootSlot()" [class]="styles().root({ class: [ui()?.['root'], rootClass()] })">
      <textarea
        #control
        data-slot="base"
        [attr.id]="field.id()"
        [attr.name]="field.name()"
        [attr.rows]="rows()"
        [attr.placeholder]="placeholder()"
        [class]="styles().base({ class: ui()?.['base'] })"
        [disabled]="field.disabled()"
        [required]="required() ?? false"
        [uiAttrs]="controlAttrs()"
        [uiFieldValue]="modelValue()"
        (input)="onInput($event)"
        (change)="onChange($event)"
        (blur)="onBlur($event)"
        (focus)="field.emitFormFocus()"
      ></textarea>
      <ng-content />
      <ui-control-end end="leading" [styles]="styles()" [ui]="ui()" [content]="slots()['leading']" [icon]="startIcon()" />
      <ui-control-end end="trailing" [styles]="styles()" [ui]="ui()" [content]="slots()['trailing']" [icon]="endIcon()" />
    </div>
  `,
})
export class UiTextarea<T = string> extends UiTextControl<T> {
  readonly rows = input(3, { transform: orDefault(3) });
  /** The most lines it grows to; 0 for no end. */
  readonly maxrows = input(0, { transform: orDefault(0) });
  readonly autoresize = input<boolean>();

  protected readonly control = viewChild<ElementRef<HTMLTextAreaElement>>('control');
  /** The `<textarea>` itself. */
  readonly textareaRef = computed(() => this.control()?.nativeElement);

  protected readonly styles = componentTheme('textarea', theme, () => ({ ...this.variants(), autoresize: this.autoresize() }));

  constructor() {
    super();
    afterRenderEffect(() => {
      this.modelValue();
      this.autoResize();
    });
  }

  /** Gives the field as many lines as its text needs. */
  autoResize(): void {
    const textarea = this.textareaRef();
    if (!this.autoresize() || !textarea) return;
    const rows = this.rows();
    textarea.rows = rows;
    const { overflow } = textarea.style;
    textarea.style.overflow = 'hidden';
    const { paddingTop, paddingBottom, lineHeight } = getComputedStyle(textarea);
    const height = textarea.scrollHeight - Number.parseInt(paddingTop) - Number.parseInt(paddingBottom);
    const needed = height / Number.parseInt(lineHeight);
    if (needed > rows) textarea.rows = this.maxrows() ? Math.min(needed, this.maxrows()) : needed;
    textarea.style.overflow = overflow;
  }
}

export type TextareaProps = InputsOf<UiTextarea>;
