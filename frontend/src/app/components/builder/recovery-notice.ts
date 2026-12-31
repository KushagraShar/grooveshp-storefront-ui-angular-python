import { Component, computed, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { useRequestURL } from '@core/request';
import { TimeText } from '@core/time-text';
import { UiAlert } from '@ui/alert/alert';
import { UiSlot } from '@ui/core/slot';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { clearBuilderRecovery, readBuilderRecovery } from '@app/utils/builder-recovery';
import type { BuilderRecovery } from '@app/utils/builder-recovery';
import { sameWorkingCopy } from '@app/utils/builder-working-copy';
import { MESSAGES } from './recovery-notice.i18n';

@Component({
  selector: 'app-builder-recovery-notice',
  imports: [TimeText, UiAlert, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './recovery-notice.html',
})
export class BuilderRecoveryNotice {
  protected readonly i18n = useStoreI18n('components/Builder/RecoveryNotice', MESSAGES);
  private readonly store = useBuilderEditorStore();
  private readonly host = useRequestURL().host;

  /**
   * Changes an earlier session kept in this browser and could not save (its
   * session ended, or the store could not be reached), read ONCE as each
   * document opens: what this session keeps while it runs is its own, never
   * offered back to it. Restoring makes them a change of this session
   * (undoable, saved); dismissing forgets them.
   */
  private readonly offered = signal<Record<string, BuilderRecovery>>({});
  private readonly seen = new Set<string>();

  protected readonly kept = computed(() =>
    this.store.canEdit()
      ? Object.entries(this.offered()).map(([key, recovery]) => ({
          key,
          recovery,
          changedSince: recovery.revision !== this.store.opened()[key]?.meta.draftRevision,
        }))
      : [],
  );

  constructor() {
    watch(
      () => Object.keys(this.store.opened()),
      (keys) => {
        for (const key of keys) {
          if (this.seen.has(key)) continue;
          this.seen.add(key);
          const recovery = readBuilderRecovery(this.host, key);
          if (recovery && !sameWorkingCopy(recovery.copy, this.store.opened()[key]!.copy)) {
            this.offered.set({ ...this.offered(), [key]: recovery });
          }
        }
      },
      { immediate: true },
    );
  }

  protected forget(key: string): void {
    clearBuilderRecovery(this.host, key);
    const { [key]: _, ...rest } = this.offered();
    this.offered.set(rest);
  }

  protected restore(key: string, recovery: BuilderRecovery): void {
    this.store.change(key, recovery.copy);
    this.forget(key);
  }
}
