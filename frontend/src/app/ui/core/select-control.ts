import { Directive, computed, contentChildren, input, output } from '@angular/core';
import type { Signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import type { RootAttrs } from './attrs';
import { useComponentIcons } from './component-icons';
import { useFieldGroup } from './field-group';
import { useFormField } from './form-field';
import type { FloatingContent } from './overlay/content';
import { contentAttrs } from './overlay/content';
import { controlled } from './overlay/controlled';
import { uniqueId } from './overlay/dom';
import { drawnGroups, isChoice, sameValue } from './select-items';
import type { CompareBy, DrawnItem, SelectItems } from './select-items';
import { UiSlot, slotMap } from './slot';
import type { SlotMap } from './slot';
import { orDefault } from './theme';
import type { UiOverrides } from './theme';
import type { ClassValue } from './tv';

const isEmpty = (value: unknown) => value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

/** What `UiSelect` and `UiSelectMenu` have in common: a button that shows the chosen one of the items it opens. */
@Directive()
export abstract class UiSelectControl<T> {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly placeholder = input<string>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  readonly items = input<SelectItems>();
  readonly labelKey = input('label', { transform: orDefault('label') });
  readonly descriptionKey = input('description', { transform: orDefault('description') });
  readonly modelValue = input<T | null>();
  readonly modelValueChange = output<T>();
  /** Where the list stands, handlers of it and attributes for it. */
  readonly content = input<FloatingContent>();
  readonly icon = input<string>();
  readonly leadingIcon = input<string>();
  /** The icon at the end; an empty text for none. */
  readonly trailingIcon = input<string>();
  readonly loading = input<boolean>();
  readonly rootClass = input<ClassValue>();
  /** Attributes for the button. */
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  /** The property of an item that is its value; without one the item itself is. */
  abstract readonly valueKey: Signal<string | undefined>;
  protected readonly compareBy: Signal<CompareBy | undefined> = computed(() => undefined);

  private readonly appIcons = useAppConfig().ui.icons;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly fieldGroup = useFieldGroup();
  protected readonly drawnSize = computed(() => this.size() ?? this.fieldGroup.size() ?? this.field.size() ?? 'md');
  private readonly icons = useComponentIcons(() => ({
    icon: this.icon(),
    leadingIcon: this.leadingIcon(),
    trailingIcon: this.trailingIcon() ?? this.appIcons['chevronDown'],
    loading: this.loading(),
  }));
  protected readonly startIcon = this.icons.startIcon;
  protected readonly endIcon = this.icons.endIcon;
  /** The variants of the theme that both have. */
  protected readonly variants = computed(() => ({
    color: this.field.color(),
    variant: this.variant(),
    size: this.drawnSize(),
    loading: this.loading(),
    highlight: this.field.highlight(),
    leading: this.icons.isLeading() || !!this.slots()['leading'],
    trailing: this.icons.isTrailing() || !!this.slots()['trailing'],
    fieldGroup: this.fieldGroup.orientation(),
  }));
  protected readonly buttonAttrs = computed(() => ({ ...this.rootAttrs(), ...this.field.ariaAttrs() }));

  protected readonly value = controlled<T | null>(this.modelValue, { emit: value => this.take(value as T) }, () => null);
  protected readonly groups = computed(() => drawnGroups(this.items(), { value: this.valueKey(), label: this.labelKey(), description: this.descriptionKey() }));
  protected readonly choices = computed(() => this.groups().flat().filter(isChoice));
  protected readonly selected = computed(() => this.choices().find(item => this.isSelected(item)));
  /** What the button says, or `undefined` when nothing is chosen. */
  protected readonly shown = computed(() => {
    const value = this.value();
    const selected = this.selected();
    if (selected) return selected.label;
    if (isEmpty(value)) return undefined;
    return typeof value === 'object' ? (value as Record<string, string | undefined>)[this.labelKey()] : String(value);
  });
  /** What the slots of the button get. */
  protected readonly buttonContext = computed(() => ({ modelValue: this.value(), item: this.selected()?.item, open: this.isOpen() }));

  protected abstract readonly isOpen: Signal<boolean>;
  protected readonly contentId = uniqueId('select-content');
  protected readonly attrs = computed(() => contentAttrs(this.content()));

  protected isSelected({ value }: DrawnItem): boolean {
    return sameValue(value, this.value(), this.compareBy());
  }

  private take(value: T): void {
    this.modelValueChange.emit(value);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }
}
