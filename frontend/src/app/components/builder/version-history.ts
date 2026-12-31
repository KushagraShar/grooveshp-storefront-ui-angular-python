import { booleanAttribute, Component, computed, input, model, signal } from '@angular/core';
import { log } from '@core/log';
import { watch, writableComputed } from '@core/reactivity';
import { TimeText } from '@core/time-text';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiSelect } from '@ui/select/select';
import { UiSlideover } from '@ui/slideover/slideover';
import { useToast } from '@ui/toast/use-toast';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { BuilderWorkingCopy } from '@shared/types/builder-editor';
import { useApiError } from '@app/composables/use-api-error';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderHistoryStore } from '@app/stores/builder-history';
import { builderHistoryRows, groupBuilderHistoryByDay } from '@app/utils/builder-history';
import type { BuilderHistoryRow } from '@app/utils/builder-history';
import { MESSAGES } from './version-history.i18n';
import { BuilderVersionPreview } from './version-preview';

const ICONS = {
  draft: 'i-lucide-pencil-line',
  checkpoint: 'i-lucide-bookmark',
  publish: 'i-lucide-globe',
  restore: 'i-lucide-history',
} as const satisfies Record<BuilderHistoryRow['kind'], string>;

/** The body fills the panel edge to edge. */
const panelUi = { body: 'p-0 sm:p-0' };

@Component({
  selector: 'app-builder-version-history',
  imports: [
    BuilderVersionPreview,
    TimeText,
    UiBadge,
    UiButton,
    UiEmpty,
    UiFormField,
    UiIcon,
    UiInput,
    UiModal,
    UiSelect,
    UiSlideover,
    UiSlot,
    UiTooltip,
  ],
  host: { 'data-host': '' },
  templateUrl: './version-history.html',
})
export class BuilderVersionHistory {
  readonly inMenu = input(false, { transform: booleanAttribute });
  readonly open = model<boolean>(false);

  protected readonly ICONS = ICONS;
  protected readonly panelUi = panelUi;

  protected readonly i18n = useStoreI18n('components/Builder/VersionHistory', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  protected readonly store = useBuilderEditorStore();
  protected readonly history = useBuilderHistoryStore();
  protected readonly builderEditorView = useBuilderEditorView();
  protected readonly builderLabels = useBuilderLabels();

  /**
   * Whose history is shown: the page being edited, one of its section groups
   * or the theme (`documentsWith`), the page unless another is picked. Opening
   * another page shows that page's again.
   */
  protected readonly subjects = computed(() =>
    this.store
      .documentsWith(this.builderEditorView.documentKey())
      .map((key) => ({ label: this.builderLabels.documentLabel(key), value: key })),
  );

  private readonly picked = signal<string | undefined>(undefined);

  protected readonly historyKey = writableComputed({
    get: () =>
      this.subjects().find(({ value }) => value === this.picked())?.value ?? this.builderEditorView.documentKey(),
    set: (key: string) => {
      this.picked.set(key);
    },
  });

  protected readonly rows = computed(() =>
    builderHistoryRows(this.store.opened()[this.historyKey()]?.meta, this.history.versions()),
  );
  protected readonly days = computed(() => groupBuilderHistoryByDay(this.rows()));

  /** Whether a version was found to be in a format this editor cannot open: it is not offered to put back. */
  protected readonly unreadableRow = (row: BuilderHistoryRow) =>
    row.number !== undefined && this.history.unreadable().has(row.number);

  /**
   * Looking at a version: what it holds is read when it is asked for, and drawn
   * in a canvas of its own, on the page being edited: a group's version around
   * it, the theme's as its look.
   */
  protected readonly previewing = signal<{ key: string; row: BuilderHistoryRow; copy: BuilderWorkingCopy } | undefined>(
    undefined,
  );

  protected readonly previewOpen = signal(false);
  protected readonly reading = signal<number | undefined>(undefined);

  /**
   * Putting a version back asks first: it replaces the draft. The version is
   * held with the document it is of, so it is put back there whatever the
   * document switch shows by then (it stays usable while a preview is read).
   */
  protected readonly restoring = signal<{ key: string; row: BuilderHistoryRow } | undefined>(undefined);

  protected readonly confirmOpen = writableComputed({
    get: () => this.restoring() !== undefined,
    set: (value: boolean) => {
      if (!value) this.restoring.set(undefined);
    },
  });

  protected readonly busy = signal(false);

  /** A named save: the draft kept as a version, with a note. */
  protected readonly saveOpen = signal(false);

  protected readonly note = signal('');

  constructor() {
    watch(this.builderEditorView.documentKey, () => {
      this.picked.set(undefined);
    });
    watch([this.open, this.historyKey], ([isOpen, key]) => {
      if (isOpen) void this.history.load(key);
    });
  }

  protected rowTitle(row: BuilderHistoryRow): string {
    if (row.kind === 'draft') return this.i18n.t('draft');
    // A restore says which version it put back.
    if (row.kind === 'restore' && row.restoredFrom !== null)
      return this.i18n.t('kind.restoreFrom', { number: row.number, from: row.restoredFrom });
    return this.i18n.t(`kind.${row.kind}`, { number: row.number });
  }

  protected async preview(row: BuilderHistoryRow): Promise<void> {
    if (row.number === undefined) return;
    const key = this.historyKey();
    this.reading.set(row.number);
    try {
      const copy = await this.history.read(key, row.number);
      if (!copy) {
        this.toast.add({
          title: this.i18n.t('unreadable.title'),
          description: this.i18n.t('unreadable.description'),
          color: 'warning',
          icon: 'i-lucide-file-warning',
        });
        return;
      }
      this.previewing.set({ key, row, copy });
      this.previewOpen.set(true);
    } catch (error) {
      log.error({ action: 'builder:version_read', document: key, version: row.number, error });
      this.apiError.notify('builder:version-read', error, { title: this.i18n.t('readFailed') });
    } finally {
      this.reading.set(undefined);
    }
  }

  protected async restore(): Promise<void> {
    const { key, row } = this.restoring() ?? {};
    if (!key || !row || row.number === undefined) return;
    this.busy.set(true);
    try {
      const result = await this.history.restore(key, row.number, this.i18n.t('beforeRestore', { number: row.number }));
      if (result === 'restored') {
        this.toast.add({
          title: this.i18n.t('restored', { title: this.rowTitle(row) }),
          icon: 'i-lucide-undo-2',
          color: 'success',
        });
        this.restoring.set(undefined);
        this.previewOpen.set(false);
      } else if (result === 'conflict') {
        // The conflict dialog takes over: nothing else is left open over it.
        this.restoring.set(undefined);
        this.previewOpen.set(false);
        this.open.set(false);
      } else {
        this.toast.add({
          title: this.i18n.t(`restoreFailed.${result}.title`, { document: this.builderLabels.documentLabel(key) }),
          description: this.i18n.t(`restoreFailed.${result}.description`),
          color: 'error',
          icon: 'i-lucide-circle-alert',
        });
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    try {
      await this.history.save(this.historyKey(), this.note().trim());
      this.toast.add({ title: this.i18n.t('saved'), icon: 'i-lucide-bookmark', color: 'success' });
      this.saveOpen.set(false);
      this.note.set('');
    } catch (error) {
      log.error({ action: 'builder:checkpoint', document: this.historyKey(), error });
      this.apiError.notify('builder:checkpoint', error, {
        title: this.i18n.t('saveFailed.title'),
        fallback: this.i18n.t('saveFailed.description'),
      });
    } finally {
      this.busy.set(false);
    }
  }
}
