import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiSelectMenu } from '@ui/select-menu/select-menu';

/**
 * A `ui-select-menu` for one value of a short list, named by its field and by
 * what it shows. It is a button, and a label is the whole name of a button:
 * "Region" alone never says which one is picked (WCAG 2.5.3, 4.1.2).
 *
 * `icon`, `size`, `color` and `name` are the menu's own.
 */
@Component({
  selector: 'app-form-picker',
  imports: [UiSelectMenu],
  host: { 'data-host': '' },
  templateUrl: './picker.html',
})
export class FormPicker<T extends string> {
  /** What the field asks for. */
  readonly label = input.required<string>();

  readonly items = input.required<Array<{ label: string | undefined; value: T; disabled?: boolean }>>();
  readonly placeholder = input<string>();

  /** Offers a button that empties it. */
  readonly clear = input(false, { transform: booleanAttribute });

  readonly name = input<string>();
  readonly disabled = input<boolean>();
  readonly icon = input<string>();
  readonly size = input<string>();
  readonly color = input<string>();

  readonly modelValue = model<T>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  /** The menu's own view of them: a generic value is more than its types can follow. */
  protected readonly options = computed<Array<{ label: string | undefined; value: string; disabled?: boolean }>>(() =>
    this.items(),
  );

  protected readonly accessibleName = computed(() => {
    const shown = this.items().find((item) => item.value === this.modelValue())?.label ?? this.placeholder();
    return shown ? `${this.label()}: ${shown}` : this.label();
  });

  /** The menu writes `null` when it is emptied: no item has it, and the model is then `undefined`. */
  protected pick(value: string | null | undefined) {
    this.modelValue.set(this.items().find((item) => item.value === value)?.value);
  }
}
