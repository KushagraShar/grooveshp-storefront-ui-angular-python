import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { drawnChoices } from '../core/choice-items';
import type { ChoiceItem, ChoiceValue, DrawnChoice } from '../core/choice-items';
import type { InputsOf } from '../core/component-inputs';
import { controlValue } from '../core/control-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { UiLabel } from '../core/label';
import { useLocale } from '../core/locale';
import { uniqueId } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/radio-group';

export type RadioGroupItem<V extends ChoiceValue = string> = ChoiceItem<V>;

/** A question with one answer out of a few, as a list or as cards. The slots `label` and `description` draw those of every item. */
@Component({
  selector: 'ui-radio-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiHiddenInput, UiIcon, UiLabel],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './radio-group.html',
})
export class UiRadioGroup<V extends ChoiceValue = string> {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly items = input<readonly (string | number | ChoiceItem<V>)[]>();
  readonly legend = input<string>();
  readonly color = input<string>();
  readonly size = input<string>();
  /** `list`, or `card` and `table`, whose whole item is its label. */
  readonly variant = input('list', { transform: orDefault('list') });
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  /** The side the radio stands on, or `hidden` for one that only its item shows. */
  readonly indicator = input<string>();
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  readonly modelValue = input<V | null>();
  readonly defaultValue = input<V>();
  readonly modelValueChange = output<V>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly dir = useLocale().dir;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }), { bind: false });
  private readonly ownId = uniqueId('radios');
  protected readonly groupId = computed(() => this.field.id() ?? this.ownId);
  protected readonly choices = computed(() => drawnChoices(this.items(), this.groupId()));

  protected readonly picked = controlValue<V | null | undefined>(this.modelValue, this.modelValueChange, () => this.defaultValue());
  /** The one radio that Tab leads to: the checked one, else the first. */
  protected readonly tabStop = computed(() => {
    const open = this.choices().filter(item => !this.isOff(item));
    return (open.find(item => item.value === this.picked()) ?? open[0])?.value;
  });

  protected readonly styles = componentTheme('radioGroup', theme, () => ({
    size: this.field.size(),
    color: this.field.color(),
    highlight: this.field.highlight(),
    disabled: this.field.disabled(),
    required: this.required(),
    orientation: this.orientation(),
    variant: this.variant(),
    indicator: this.indicator(),
  }));

  protected isOff(item: DrawnChoice<V>): boolean {
    return !!item.disabled || this.field.disabled();
  }

  protected pick(event: Event, { value }: DrawnChoice<V>): void {
    // A click on a radio is its own affair, not one on the card around it.
    event.stopPropagation();
    if (value === this.picked()) return;
    this.picked.set(value);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }

  /** An arrow key moves the focus and picks what it comes to; Home and End only move it. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') event.preventDefault();
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const intent = focusIntent(event.key, this.orientation(), this.dir());
    if (!intent) return;
    event.preventDefault();
    const radio = event.currentTarget as HTMLButtonElement;
    const open = radio.closest('fieldset')!.querySelectorAll<HTMLButtonElement>('[role=radio]:enabled');
    const target = focusTarget([...open], radio, intent);
    target?.focus();
    if (event.key.startsWith('Arrow')) target?.click();
  }
}

export type RadioGroupProps = InputsOf<UiRadioGroup>;
