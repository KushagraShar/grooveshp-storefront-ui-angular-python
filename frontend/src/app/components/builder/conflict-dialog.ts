import { Component, computed, signal } from '@angular/core';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { TimeText } from '@core/time-text';
import { TranslatedText } from '@core/translated-text';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiModal } from '@ui/modal/modal';
import type { DocumentDetail } from '@shared/openapi/types.gen';
import { ZodBuilderDraft, ZodBuilderOverlay } from '@shared/schemas/builder-editor';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { $api } from '@app/utils/api';
import { changedSections } from '@app/utils/builder-working-copy';
import { MESSAGES } from './conflict-dialog.i18n';

@Component({
  selector: 'app-builder-conflict-dialog',
  imports: [TimeText, TranslatedText, UiButton, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './conflict-dialog.html',
})
export class BuilderConflictDialog {
  protected readonly i18n = useStoreI18n('components/Builder/ConflictDialog', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  private readonly store = useBuilderEditorStore();
  private readonly autosave = useBuilderAutosaveStore();

  /** Their saved document, read when the conflict appears, to say what differs and to load it. */
  protected readonly theirs = signal<DocumentDetail | undefined>(undefined);

  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  protected readonly conflict = computed(() => this.autosave.conflict());

  /** The sections the two versions disagree on, by the name the outline gives them. */
  protected readonly changed = computed(() => {
    const key = this.conflict()?.key;
    const mine = key ? this.store.opened()[key]?.copy : undefined;
    const theirDraft = ZodBuilderDraft.safeParse(this.theirs()?.draft);
    const theirI18n = ZodBuilderOverlay.safeParse(this.theirs()?.i18n);
    if (!mine || !theirDraft.success || !theirI18n.success) return [];
    const theirCopy = { draft: theirDraft.data, i18n: theirI18n.data };
    return changedSections(mine, theirCopy).map((id) => {
      const node = mine.draft.sections[id] ?? theirCopy.draft.sections[id]!;
      return this.builderLabels.nodeLabel(node);
    });
  });

  protected readonly who = computed(() => this.conflict()?.updatedBy?.name ?? this.i18n.t('someone'));
  protected readonly isOwnApp = computed(
    () =>
      Boolean(this.conflict()?.agent) &&
      this.store.staffId() !== undefined &&
      this.conflict()?.updatedBy?.id === this.store.staffId()!,
  );

  /** The document saved in between, as the editor names it everywhere: the page, a section group or the theme. */
  protected readonly documentName = computed(() =>
    this.conflict() ? this.builderLabels.documentLabel(this.conflict()!.key) : '',
  );

  constructor() {
    watch(
      () => this.conflict()?.key,
      async (key) => {
        this.theirs.set(undefined);
        this.failed.set(false);
        if (!key) return;
        try {
          this.theirs.set(await $api(`/api/builder/documents/${encodeURIComponent(key)}`));
        } catch (error) {
          log.error({ action: 'builder:conflict_read', document: key, error });
          this.failed.set(true);
        }
      },
      { immediate: true },
    );
  }

  protected async keepMine(): Promise<void> {
    const key = this.conflict()?.key;
    if (!key) return;
    this.busy.set(true);
    try {
      await this.autosave.keepMine(key);
    } finally {
      this.busy.set(false);
    }
  }

  protected loadTheirs(): void {
    const key = this.conflict()?.key;
    if (!key || !this.theirs()) return;
    if (this.store.takeTheirs(key, this.theirs()!)) {
      this.autosave.settled(key);
    } else {
      this.failed.set(true);
    }
  }
}
