import { booleanAttribute, Component, computed, input, linkedSignal, model } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiColorPicker } from '@ui/color-picker/color-picker';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiPopover } from '@ui/popover/popover';
import { HEX_COLOR_RE } from '@shared/theme/constants';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './theme-color-field.i18n';

/**
 * One colour of the theme: a swatch that opens a colour picker, and the
 * colour as `#RRGGBB` to type or paste. Only a whole `#RRGGBB` reaches the
 * theme; anything else stays in the field, marked, until it is one.
 */
@Component({
  selector: 'app-builder-theme-color-field',
  imports: [UiButton, UiColorPicker, UiFormField, UiInput, UiPopover, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './theme-color-field.html',
})
export class BuilderThemeColorField {
  readonly label = input.required<string>();
  readonly description = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly modelValue = model.required<string>();

  protected readonly String = String;

  protected readonly i18n = useStoreI18n('components/Builder/ThemeColorField', MESSAGES);

  /** What is typed, which follows the colour unless it is being typed into. */
  protected readonly typed = linkedSignal(() => this.modelValue());

  protected readonly invalid = computed(() => !HEX_COLOR_RE.test(this.typed()));

  protected type(value: string): void {
    this.typed.set(value.trim());
    if (HEX_COLOR_RE.test(this.typed())) this.modelValue.set(this.typed().toLowerCase());
  }

  protected pick(value: string | undefined): void {
    if (value && HEX_COLOR_RE.test(value)) this.modelValue.set(value.toLowerCase());
  }
}
