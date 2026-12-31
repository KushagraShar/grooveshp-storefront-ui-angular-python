import { booleanAttribute, Component, input, model } from '@angular/core';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { FormPicker } from '@app/components/form/picker';
import { RegionPickerAutofill } from '@app/components/region-picker/autofill';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './region-picker.i18n';

@Component({
  selector: 'app-region-picker',
  imports: [FormPicker, RegionPickerAutofill, UiButton],
  host: { 'data-host': '' },
  templateUrl: './region-picker.html',
})
export class RegionPicker {
  /** What the field asks for: a region, a prefecture. */
  readonly label = input.required<string>();

  readonly items = input.required<Array<{ label: string | undefined; value: string; disabled?: boolean }>>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly placeholder = input<string>();
  readonly icon = input<string>();
  readonly size = input<string>();
  readonly color = input<string>();

  /**
   * Asks for the regions again; set only while they could not be read. The
   * picker then says so and offers it, or a required region would leave the
   * form with no way on.
   */
  readonly retry = input<() => Promise<void>>();

  readonly modelValue = model<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/RegionPicker', MESSAGES);
}
