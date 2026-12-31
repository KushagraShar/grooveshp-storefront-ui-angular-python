import { Component, computed, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { BuilderRecordRef, LinkRefKind } from '@shared/types/builder';
import { useLazyApi } from '@app/composables/use-api';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './record-list.i18n';
import { BuilderRecordPicker } from './record-picker';

@Component({
  selector: 'app-builder-record-list',
  imports: [BuilderRecordPicker, UiButton, UiIcon, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './record-list.html',
})
export class BuilderRecordList {
  /** The kind of record the list holds. */
  readonly kind = input.required<LinkRefKind>();

  /** The ids chosen, in the order they are kept. */
  readonly ids = input.required<readonly number[]>();

  /** Most records the list may hold. */
  readonly max = input.required<number>();

  /** Whether the order is the merchant's to set (a hand-picked list); else the list is a set. */
  readonly ordered = input.required<boolean>();

  /** The setting's name, for the controls' accessible names. */
  readonly label = input.required<string>();

  readonly disabled = input.required<boolean>();

  readonly update = output<number[]>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Builder/RecordList', MESSAGES);
    // The names of the records chosen, asked once for all of them.
    const { data: labels } = useLazyApi('/api/builder/link-labels', {
      query: computed(() => ({ [this.kind()]: this.ids().join(',') })),
      enabled: computed(() => this.ids().length > 0),
    });
    const rows = computed(() =>
      this.ids().map((id) => {
        const known = labels()?.[this.kind()]?.[String(id)];
        return {
          id,
          label: known?.label ?? t('record', { id }),
          unavailable: known !== undefined && known.active !== true,
        };
      }),
    );
    const full = computed(() => this.ids().length >= this.max());
    const add = (ref: BuilderRecordRef | undefined): void => {
      if (ref && typeof ref.id === 'number' && !this.ids().includes(ref.id)) this.update.emit([...this.ids(), ref.id]);
    };
    const remove = (index: number): void => {
      this.update.emit(this.ids().filter((_, at) => at !== index));
    };
    const move = (index: number, delta: -1 | 1): void => {
      const next = [...this.ids()];
      const [id] = next.splice(index, 1);
      next.splice(index + delta, 0, id!);
      this.update.emit(next);
    };
    return { t, rows, full, add, remove, move };
  });
}
