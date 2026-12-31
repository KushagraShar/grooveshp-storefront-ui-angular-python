import { booleanAttribute, Component, computed, input, model, signal } from '@angular/core';
import { until } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { TimeText } from '@core/time-text';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiSeparator } from '@ui/separator/separator';
import { useToast } from '@ui/toast/use-toast';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { PreviewLink } from '@shared/openapi/types.gen';
import { builderDocumentAnswersSearch, builderSharePath, parseBuilderDocumentKey } from '@shared/utils/builder-editor';
import { useApiError } from '@app/composables/use-api-error';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { builderPreviewWord, useBuilderPreviewRecord } from '@app/composables/use-builder-preview-record';
import { useCopy } from '@app/composables/use-copy';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderShareStore } from '@app/stores/builder-share';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './share-dialog.i18n';

@Component({
  selector: 'app-builder-share-dialog',
  imports: [TimeText, UiButton, UiEmpty, UiFormField, UiInput, UiModal, UiSeparator, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './share-dialog.html',
})
export class BuilderShareDialog {
  readonly inMenu = input(false, { transform: booleanAttribute });
  readonly open = model<boolean>(false);

  protected readonly i18n = useStoreI18n('components/Builder/ShareDialog', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  private readonly localePath = useLocalePath();
  private readonly store = useBuilderEditorStore();
  protected readonly share = useBuilderShareStore();
  private readonly builderEditorView = useBuilderEditorView();
  protected readonly builderLabels = useBuilderLabels();
  protected readonly copy = useCopy({ copiedFor: 2000 });

  /** The search page is shared searching for a word of the newest product, as the canvas shows it. */
  private readonly builderPreviewRecord = useBuilderPreviewRecord(() =>
    this.open() && builderDocumentAnswersSearch(this.builderEditorView.documentKey() ?? '') ? 'product' : undefined,
  );

  protected readonly note = signal('');
  protected readonly busy = signal(false);

  /** The link just made: its address is shown once, because Django keeps only the token's hash. */
  protected readonly created = signal<string | undefined>(undefined);

  /** What a link freezes: the page and the section groups around it, as the preview draws them. */
  protected readonly documents = computed(() => [
    this.builderEditorView.documentKey(),
    ...this.store.madeGroups().map(({ key }) => key),
  ]);

  constructor() {
    watch(this.open, (isOpen) => {
      if (isOpen) void this.share.load();
      else this.created.set(undefined);
    });
  }

  protected async create(): Promise<void> {
    this.busy.set(true);
    try {
      const result = await this.share.create(this.documents(), this.note().trim());
      if (result === 'unsaved') {
        this.toast.add({
          title: this.i18n.t('unsaved.title'),
          description: this.i18n.t('unsaved.description'),
          color: 'warning',
          icon: 'i-lucide-cloud-off',
        });
        return;
      }
      if (result === 'conflict') {
        this.open.set(false);
        return;
      }
      // A link made while that product is still being found would open on no search. One that cannot be read, or that the store has not, makes the link without.
      await until(this.builderPreviewRecord.status).not.toBe('pending');
      const word = this.builderPreviewRecord.record()
        ? builderPreviewWord(this.builderPreviewRecord.record()!.name)
        : undefined;
      const path = this.localePath(
        pathLocation(
          builderSharePath(result.token, parseBuilderDocumentKey(this.builderEditorView.documentKey()).name!, word),
        ),
      );
      this.created.set(new URL(path, window.location.origin).href);
      this.note.set('');
    } catch (error) {
      this.apiError.notify('builder:share-create', error, {
        title: this.i18n.t('createFailed'),
        fallback: this.i18n.t('tryAgain'),
      });
    } finally {
      this.busy.set(false);
    }
  }

  protected async revoke(link: PreviewLink): Promise<void> {
    try {
      await this.share.revoke(link.id);
      this.toast.add({ title: this.i18n.t('revoked'), icon: 'i-lucide-link-2-off', color: 'success' });
    } catch (error) {
      this.apiError.notify('builder:share-revoke', error, {
        title: this.i18n.t('revokeFailed'),
        fallback: this.i18n.t('tryAgain'),
      });
    }
  }
}
