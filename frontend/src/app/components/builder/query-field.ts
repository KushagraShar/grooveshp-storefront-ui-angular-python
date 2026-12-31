import { Component, computed, input, output } from '@angular/core';
import type { SelectItem } from '@ui/core/select-items';
import { UiFormField } from '@ui/form-field/form-field';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiSelect } from '@ui/select/select';
import { BLOG_POST_ORDERINGS, DATA_LIMITS, PRODUCT_ORDERINGS, PRODUCT_STOCK_MODES } from '@shared/constants/builder';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { BUILDER_QUERY_MODES, builderQueryDefault, builderQueryIds, builderQueryPatch } from '@app/utils/builder-query';
import type { BuilderQueryDescriptor } from '@app/utils/builder-query';
import type { BuilderSettingField } from '@app/utils/builder-settings-fields';
import { BuilderNumberInput } from './number-input';
import { MESSAGES } from './query-field.i18n';
import { BuilderRecordList } from './record-list';
import { BuilderRecordPicker } from './record-picker';

const UNSET = '@unset';

@Component({
  selector: 'app-builder-query-field',
  imports: [BuilderNumberInput, BuilderRecordList, BuilderRecordPicker, UiFormField, UiRadioGroup, UiSelect],
  host: { 'data-host': '' },
  templateUrl: './query-field.html',
})
export class BuilderQueryField {
  /** The setting: its source and the most records it may list. */
  readonly field = input.required<Extract<BuilderSettingField, { kind: 'query' }>>();

  /** The descriptor stored, or none yet. */
  readonly value = input.required<unknown>();

  /** The setting's name, for the controls' accessible names. */
  readonly label = input.required<string>();

  readonly disabled = input.required<boolean>();

  /** The whole descriptor, which is closed: a key left out is a key the list does not have. */
  readonly update = output<BuilderQueryDescriptor>();

  protected readonly DATA_LIMITS = DATA_LIMITS;

  protected readonly i18n = useStoreI18n('components/Builder/QueryField', MESSAGES);

  protected readonly descriptor = computed<BuilderQueryDescriptor | undefined>(() =>
    typeof this.value() === 'object' && this.value() !== null && !Array.isArray(this.value())
      ? (this.value() as BuilderQueryDescriptor)
      : undefined,
  );

  protected readonly modes = computed<readonly string[]>(() => BUILDER_QUERY_MODES[this.field().source]);
  protected readonly mode = computed(() => {
    const mode = this.descriptor()?.['mode'];
    return typeof mode === 'string' ? mode : undefined;
  });
  protected readonly modeItems = computed(() =>
    this.modes().map((value) => ({ value, label: this.i18n.t(`mode.${this.field().source}.${value}`) })),
  );

  /** The products and posts a rule orders by, and the ways it may. */
  protected readonly orderingItems = computed<SelectItem[]>(() =>
    (this.field().source === 'product' ? PRODUCT_ORDERINGS : BLOG_POST_ORDERINGS).map((value) => ({
      value,
      label: this.i18n.t(`ordering.${value}`),
    })),
  );

  /** The stock choices; "as they come" is the absence of the key, so an untouched list and a reset one are the same document. */
  protected readonly stockItems = computed(() => [
    { label: this.i18n.t('stock.any'), value: UNSET },
    ...PRODUCT_STOCK_MODES.map((value) => ({ value, label: this.i18n.t(`stock.${value}`) })),
  ]);

  protected readonly stock = computed(
    () => PRODUCT_STOCK_MODES.find((mode) => mode === this.descriptor()?.stock) ?? UNSET,
  );
  protected readonly limit = computed(() => {
    const limit = this.descriptor()?.['limit'];
    return typeof limit === 'number' ? limit : undefined;
  });
  protected readonly ordering = computed(() => {
    const ordering = this.descriptor()?.['ordering'];
    return typeof ordering === 'string' ? ordering : undefined;
  });
  protected readonly featured = computed(() =>
    this.descriptor()?.featured === true ? 'on' : this.descriptor()?.featured === false ? 'off' : UNSET,
  );

  protected readonly featuredItems = computed(() => [
    { label: this.i18n.t('featured.any'), value: UNSET },
    { label: this.i18n.t('featured.only'), value: 'on' },
    { label: this.i18n.t('featured.not'), value: 'off' },
  ]);

  protected readonly categories = computed(() => builderQueryIds(this.descriptor(), 'categories'));
  protected readonly pickedIds = computed(() => builderQueryIds(this.descriptor(), 'ids'));
  protected readonly blogCategory = computed(() => {
    const id = this.descriptor()?.['category'];
    return typeof id === 'number' ? { kind: 'blogCategory' as const, id } : undefined;
  });
  protected readonly parent = computed(() => {
    const id = this.descriptor()?.['parent'];
    return typeof id === 'number' ? { kind: 'category' as const, id } : undefined;
  });

  protected patch(changes: BuilderQueryDescriptor): void {
    this.update.emit(builderQueryPatch(this.descriptor(), changes));
  }

  protected setMode(next: unknown): void {
    if (typeof next === 'string')
      this.update.emit(builderQueryDefault(this.field().source, next, this.field().maxLimit));
  }

  protected setFeatured(next: unknown): void {
    this.patch({ featured: next === 'on' ? true : next === 'off' ? false : undefined });
  }

  protected setOrdering(next: unknown): void {
    if (typeof next === 'string') this.patch({ ordering: next });
  }

  protected setStock(next: unknown): void {
    if (typeof next === 'string') this.patch({ stock: next === UNSET ? undefined : next });
  }

  /** A set of ids, taken out of the descriptor when it is empty: a filter that names nothing does not exist. */
  protected setCategories(ids: number[]): void {
    this.patch({ categories: ids.length > 0 ? ids : undefined });
  }
}
