import { Component, computed, input, output } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiColorPicker } from '@ui/color-picker/color-picker';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiPopover } from '@ui/popover/popover';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiSelect } from '@ui/select/select';
import { UiSwitch } from '@ui/switch/switch';
import { UiTextarea } from '@ui/textarea/textarea';
import { PICKER_REF_KINDS } from '@shared/constants/builder';
import type { ElementStyle } from '@shared/builder/nuxt-ui/style';
import { BUILDER_SEGMENTED_CHOICE_MAX } from '@shared/constants/builder-editor';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { builderRecordRefOf } from '@app/utils/builder-record-picker';
import type { BuilderSettingField as BuilderSettingFieldType } from '@app/utils/builder-settings-fields';
import type { BuilderSettingsTranslation } from '@app/utils/builder-translation';
import { settingAt } from '@app/utils/builder-working-copy';
import { BuilderActionField } from './action-field';
import { BuilderIconPicker } from './icon-picker';
import { BuilderLinkField } from './link-field';
import { BuilderMediaField } from './media-field';
import { BuilderNumberInput } from './number-input';
import { BuilderQueryField } from './query-field';
import { BuilderRecordPicker } from './record-picker';
import { BuilderRichTextField } from './rich-text-field';
import { MESSAGES } from './setting-field.i18n';
import { BuilderStyleField } from './style-field';

/** The value a choice offers for "leave it to the section": never one of a setting's own values. */
const UNSET = '@unset';

@Component({
  selector: 'app-builder-setting-field',
  imports: [
    BuilderActionField,
    BuilderIconPicker,
    BuilderLinkField,
    BuilderMediaField,
    BuilderNumberInput,
    BuilderQueryField,
    BuilderRecordPicker,
    BuilderRichTextField,
    BuilderStyleField,
    UiBadge,
    UiButton,
    UiColorPicker,
    UiFormField,
    UiInput,
    UiPopover,
    UiRadioGroup,
    UiSelect,
    UiSlot,
    UiSwitch,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './setting-field.html',
})
export class BuilderSettingField {
  /** The block whose setting this is: a setting's name and help may be the block's own (`builderSettingTextKey`). */
  readonly blockType = input.required<string>();

  readonly field = input.required<BuilderSettingFieldType>();

  /** The node's settings, the field's value read from them by its path. */
  readonly settings = input.required<Readonly<Record<string, unknown>>>();

  /** What is wrong, by field path. */
  readonly errors = input.required<ReadonlyMap<string, string>>();

  readonly disabled = input.required<boolean>();

  /**
   * Set while a language other than the draft's is edited: `settings` then
   * holds the node's translations, and `fallback` the draft's settings.
   */
  readonly translation = input<BuilderSettingsTranslation>();

  /** A new value for the setting at `path`; `undefined` takes it out (the component's own default). */
  readonly update = output<[string, unknown]>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Builder/SettingField', MESSAGES);
  protected readonly builderLabels = useBuilderLabels();

  /** Whether the field is edited in the language being edited: always in the draft's, a translatable one in another. */
  protected readonly translatable = computed(
    () => !this.translation() || this.translation()!.translatable.has(this.field().pointer),
  );

  /** The draft's value of a translatable field while it is translated: what the page shows until it is. */
  private readonly fallback = computed(() =>
    this.translation() && this.translatable() ? settingAt(this.translation()!.fallback, this.field().path) : undefined,
  );

  protected readonly fallbackText = computed(() => {
    const fallback = this.fallback();
    return typeof fallback === 'string' && fallback !== '' ? fallback : undefined;
  });

  protected readonly value = computed(() =>
    this.translation() && !this.translatable()
      ? settingAt(this.translation()!.fallback, this.field().path)
      : settingAt(this.settings(), this.field().path),
  );

  /** A field the language being edited cannot change: the same in every language. */
  protected readonly locked = computed(() => this.disabled() || !this.translatable());

  /** A translatable field with text in the draft and none in the language being edited. */
  protected readonly untranslated = computed(
    () =>
      this.translation() !== undefined &&
      this.translatable() &&
      this.fallback() !== undefined &&
      this.fallback() !== '' &&
      (this.value() === undefined || this.value() === ''),
  );

  protected readonly label = computed(() => this.builderLabels.settingLabel(this.blockType(), this.field().path));
  protected readonly help = computed(() => this.builderLabels.settingHelp(this.blockType(), this.field().path));

  /** The link an action field holds in place of an action, part of the same control. */
  protected readonly link = computed(() => {
    const field = this.field();
    return field.kind === 'action' ? field.link : undefined;
  });

  protected readonly linkValue = computed(() =>
    this.link() === undefined ? undefined : settingAt(this.translation()?.fallback ?? this.settings(), this.link()!),
  );
  protected readonly error = computed(
    () =>
      this.errors().get(this.field().path) ?? (this.link() === undefined ? undefined : this.errors().get(this.link()!)),
  );
  protected readonly text = computed(() => {
    const value = this.value();
    return typeof value === 'string' ? value : '';
  });
  protected readonly number = computed(() => {
    const value = this.value();
    return typeof value === 'number' ? value : undefined;
  });
  protected readonly list = computed<string[]>(() => {
    const value = this.value();
    return Array.isArray(value) ? value.map(String) : [];
  });
  protected readonly style = computed(() => this.value() as ElementStyle | undefined);

  /** Whether a list may take one more entry: the schema's own `maxItems`. */
  protected readonly hasRoom = computed(() => {
    const field = this.field();
    return field.kind !== 'list' || field.maxItems === undefined || this.list().length < field.maxItems;
  });

  /**
   * The kind of record a record setting names (`refs`): always one the record
   * picker finds, a link's kinds and a newsletter topic (a media id is a
   * `media` field).
   */
  protected readonly recordKind = computed(() => {
    const field = this.field();
    return field.kind === 'record' ? PICKER_REF_KINDS.find((kind) => kind === field.refKind) : undefined;
  });

  protected readonly record = computed(() => {
    const kind = this.recordKind();
    const stored = this.value();
    return kind && (typeof stored === 'number' || typeof stored === 'string')
      ? builderRecordRefOf(kind, stored)
      : undefined;
  });

  /**
   * A choice's items: its values, and "the section's own default" first when
   * the setting may be left out.
   */
  protected readonly choiceItems = computed(() => {
    const field = this.field();
    if (field.kind !== 'choice') return [];
    const items = field.options.map((option) => ({
      label: this.builderLabels.optionLabel(this.blockType(), field.path, option),
      value: option,
    }));
    return field.required ? items : [{ label: this.i18n.t('default'), value: UNSET }, ...items];
  });

  protected readonly segmented = computed(
    () => this.field().kind === 'choice' && this.choiceItems().length <= BUILDER_SEGMENTED_CHOICE_MAX,
  );
  protected readonly choice = computed(() => {
    const value = this.value();
    return typeof value === 'string' ? value : UNSET;
  });

  /** An optional switch has three states: on, off, and the section's own default. */
  protected readonly toggleItems = computed(() => [
    { label: this.i18n.t('default'), value: UNSET },
    { label: this.i18n.t('on'), value: 'on' },
    { label: this.i18n.t('off'), value: 'off' },
  ]);

  protected readonly toggle = computed(() => (this.value() === true ? 'on' : this.value() === false ? 'off' : UNSET));

  /** A step of the arrows that suits the range: a twentieth of a range up to one, else one. What is typed is kept as typed. */
  protected readonly step = computed(() => {
    const field = this.field();
    if (field.kind !== 'number' || field.integer) return 1;
    return field.min !== undefined && field.max !== undefined ? Math.min((field.max - field.min) / 20, 1) : undefined;
  });

  protected set(next: unknown): void {
    this.update.emit([this.field().path, next]);
  }

  /** A date or a time with a part missing is empty to a script (`badInput`): the saved one stays, and is shown again once the field is left. */
  protected setMoment(event: Event): void {
    const { value: next, validity } = event.target as HTMLInputElement;
    if (!validity.badInput) this.set(next || undefined);
  }

  protected showMoment(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.validity.badInput) input.value = this.text();
  }

  protected setChoice(next: unknown): void {
    this.set(next === UNSET ? undefined : next);
  }

  protected setToggle(next: unknown): void {
    this.set(next === 'on' ? true : next === 'off' ? false : undefined);
  }

  protected setListItem(index: number, item: string): void {
    this.set(this.list().map((current, at) => (at === index ? item : current)));
  }

  /** `items` with the entry at `index` moved by `delta`. */
  private moved<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item!);
    return next;
  }

  protected moveListItem(index: number, delta: -1 | 1): void {
    this.set(this.moved(this.list(), index, delta));
  }
}
