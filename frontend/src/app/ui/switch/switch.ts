import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { UiLabel } from '../core/label';
import { uniqueId } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/switch';

/** A switch for a setting that takes effect at once, with its label and a description beside it. */
@Component({
  selector: 'ui-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiHiddenInput, UiIcon, UiLabel],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './switch.html',
})
export class UiSwitch {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly label = input<string>();
  readonly description = input<string>();
  readonly color = input<string>();
  readonly size = input<string>();
  /** Shows a spinner on its thumb and cannot be pressed meanwhile. */
  readonly loading = input<boolean>();
  readonly loadingIcon = input<string>();
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  readonly modelValue = input<boolean | null>();
  readonly modelValueChange = output<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the button itself, not for the box around it; but for `data-slot`. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly ownId = uniqueId('switch');
  protected readonly buttonId = computed(() => this.field.id() ?? this.ownId);
  protected readonly isOff = computed(() => this.field.disabled() || !!this.loading());

  private readonly model = controlValue<boolean | null>(this.modelValue, this.modelValueChange, () => false);
  protected readonly checked = computed(() => this.model() === true);
  protected readonly state = computed(() => (this.checked() ? 'checked' : 'unchecked'));

  private readonly config = useAppConfig();
  protected readonly spinner = computed(() => this.loadingIcon() || this.config.ui.icons['loading']);
  protected readonly rootSlot = computed(() => this.rootAttrs()?.['data-slot'] ?? 'root');
  protected readonly buttonAttrs = computed(() => {
    const { 'data-slot': _onRoot, ...attrs } = this.rootAttrs() ?? {};
    return { ...attrs, ...this.field.ariaAttrs() };
  });
  protected readonly styles = componentTheme('switch', theme, () => ({
    size: this.field.size(),
    color: this.field.color(),
    highlight: this.field.highlight(),
    required: this.required(),
    loading: this.loading(),
    disabled: this.isOff(),
  }));

  protected toggle(): void {
    this.model.set(!this.checked());
    this.field.emitFormChange();
    this.field.emitFormInput();
  }
}
