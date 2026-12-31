import { booleanAttribute, Component, input, model } from '@angular/core';
import { useFormField } from '@ui/core/form-field';

/**
 * The named native control the browser's address autofill fills
 * (`RegionPicker`: the menu's search input cannot receive it). A change
 * here tells the form the field changed, as the menu does, so an error the
 * field shows is checked again. A component of its own because
 * `useFormField` hides the field from what its caller renders, and the
 * menu beside it needs the field.
 */
@Component({
  selector: 'app-region-picker-autofill',
  host: { 'data-host': '' },
  templateUrl: './autofill.html',
})
export class RegionPickerAutofill {
  readonly items = input.required<Array<{ label: string | undefined; value: string; disabled?: boolean }>>();
  readonly disabled = input(false, { transform: booleanAttribute });

  readonly modelValue = model<string>();

  protected readonly formField = useFormField();
}
