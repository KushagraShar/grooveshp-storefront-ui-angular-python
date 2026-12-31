import { Component, computed, input, output, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { setup } from '@core/lifecycle';
import { debouncedSignal } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiSelectMenu } from '@ui/select-menu/select-menu';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { BUILDER_LINK_SEARCH_DELAY_MS } from '@shared/constants/builder-editor';
import type { BuilderRecordRef, PickerRefKind } from '@shared/types/builder';
import { useLazyApi } from '@app/composables/use-api';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import {
  builderRecordGroups,
  builderRecordKey,
  builderRecordLabel,
  builderRecordLabelsQuery,
  builderRecordRefOf,
} from '@app/utils/builder-record-picker';
import { MESSAGES } from './record-picker.i18n';

/** One record among the choices, as `ui-select-menu` takes it. */
interface RecordItem {
  /** `<kind>:<id>` (`builderRecordKey`). */
  value: string;
  label: string;
  description?: string;
  ref: BuilderRecordRef;
}

@Component({
  selector: 'app-builder-record-picker',
  imports: [UiButton, UiIcon, UiSelectMenu, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './record-picker.html',
})
export class BuilderRecordPicker {
  /** The kinds of record it offers, in the order the results are grouped. */
  readonly kinds = input.required<readonly PickerRefKind[]>();

  /** The record chosen, or none. */
  readonly value = input.required<BuilderRecordRef | undefined>();

  /** The setting's name, for the control's accessible name. */
  readonly label = input.required<string>();

  /** Whether the choice may be cleared: a setting that may be left empty. */
  readonly clearable = input.required<boolean>();

  readonly disabled = input.required<boolean>();

  readonly update = output<BuilderRecordRef | undefined>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Builder/RecordPicker', MESSAGES);
    const appConfig = useAppConfig();
    const searchTerm = signal('');
    const query = debouncedSignal(
      computed(() => searchTerm().trim()),
      BUILDER_LINK_SEARCH_DELAY_MS,
    );
    // Django answers a term shorter than its minimum with no results, so the
    // picker asks once something is typed and leaves the rest to it.
    const {
      data: found,
      status: searchStatus,
      refresh: searchAgain,
    } = useLazyApi('/api/builder/link-search', {
      query: computed(() => ({ q: query(), kinds: this.kinds().join(',') })),
      enabled: computed(() => query() !== ''),
    });
    // The chosen record's name: a stored link holds only its kind and id.
    const { data: labels, status: labelStatus } = useLazyApi('/api/builder/link-labels', {
      query: computed(() => (this.value() ? builderRecordLabelsQuery(this.value()!) : {})),
      enabled: computed(() => this.value() !== undefined),
    });
    const current = computed(() =>
      this.value() ? builderRecordLabel(labels() ?? undefined, this.value()!) : undefined,
    );
    /** The chosen record as the menu shows it: by its name once known, by its kind and id until then. */
    const selected = computed<RecordItem | undefined>(() => {
      const ref = this.value();
      if (!ref) return undefined;
      return { value: builderRecordKey(ref), label: current()?.label ?? t(`record.${ref.kind}`, { id: ref.id }), ref };
    });
    /** Whether the chosen record can no longer be linked (unpublished, inactive or gone): a publish that still names it is refused. */
    const unavailable = computed(
      () => labelStatus() === 'success' && this.value() !== undefined && current()?.active !== true,
    );
    const items = computed(() =>
      builderRecordGroups(found()?.results ?? []).map(({ kind, results }) => [
        { type: 'label' as const, label: t(`kinds.${kind}`) },
        ...results.flatMap((result): RecordItem[] => {
          const ref = builderRecordRefOf(result.kind, result.id);
          return ref
            ? [{ value: builderRecordKey(ref), label: result.label ?? result.slug, description: result.slug, ref }]
            : [];
        }),
      ]),
    );
    /** The record picked, as a new plain reference of its kind and id, not the menu's item. */
    const choose = (item: RecordItem | null | undefined): void => {
      this.update.emit(item ? builderRecordRefOf(item.ref.kind, item.ref.id) : undefined);
    };
    /**
     * Whether the choice can be cleared now. The clearing is a button beside the
     * menu, not the menu's own `clear`: that one sits inside the menu's trigger,
     * a button itself, so the UI library keeps it out of the tab order (`tabindex="-1"`)
     * and unnamed, and a keyboard could never clear a choice.
     */
    const canClear = computed(() => this.clearable() && !this.disabled() && this.value() !== undefined);
    return {
      t,
      appConfig,
      searchTerm,
      query,
      searchStatus,
      searchAgain,
      labelStatus,
      selected,
      unavailable,
      items,
      choose,
      canClear,
    };
  });
}
