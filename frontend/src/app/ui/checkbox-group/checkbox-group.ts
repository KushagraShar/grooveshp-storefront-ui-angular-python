import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { UiCheckbox } from '../checkbox/checkbox';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { drawnChoices } from '../core/choice-items';
import type { ChoiceItem, DrawnChoice } from '../core/choice-items';
import { controlValue } from '../core/control-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { uniqueId } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/checkbox-group';

export type CheckboxGroupItem = ChoiceItem;

/** A question with several answers, each a checkbox. The slots `label` and `description` draw those of every item. */
@Component({
  selector: 'ui-checkbox-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiCheckbox, UiHiddenInput],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './checkbox-group.html',
})
export class UiCheckboxGroup {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly items = input<readonly (string | number | ChoiceItem)[]>();
  readonly legend = input<string>();
  readonly color = input<string>();
  readonly size = input<string>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  /** The most answers it takes. */
  readonly max = input<number>();
  readonly modelValue = input<readonly string[] | null>();
  readonly modelValueChange = output<string[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }), { bind: false });
  private readonly ownId = uniqueId('checkboxes');
  protected readonly groupId = computed(() => this.field.id() ?? this.ownId);
  protected readonly choices = computed(() => drawnChoices(this.items(), this.groupId()));

  private readonly model = controlValue<readonly string[] | null>(this.modelValue, this.modelValueChange, () => []);
  protected readonly picked = computed(() => this.model() ?? []);
  protected readonly isFull = computed(() => this.picked().length >= (this.max() ?? Infinity));

  protected readonly styles = componentTheme('checkboxGroup', theme, () => ({
    size: this.field.size(),
    required: this.required(),
    orientation: this.orientation(),
    color: this.field.color(),
    highlight: this.field.highlight(),
    disabled: this.field.disabled(),
  }));
  /** What every checkbox takes over from the group. */
  protected readonly itemUi = computed(() => ({ ...this.ui(), root: undefined }));

  protected toggle({ value }: DrawnChoice): void {
    const picked = this.picked();
    this.model.set(picked.includes(value) ? picked.filter(one => one !== value) : [...picked, value]);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }
}
