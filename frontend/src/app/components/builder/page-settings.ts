import { Component, computed, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiSwitch } from '@ui/switch/switch';
import { UiTextarea } from '@ui/textarea/textarea';
import { BUILDER_DOCUMENT_NODE_ID } from '@shared/constants/builder';
import { BUILDER_EDITOR_HOME_DOCUMENT, BUILDER_TEXTAREA_MIN_LENGTH } from '@shared/constants/builder-editor';
import { builderLinkingDocuments, builderRefusalOf } from '@shared/utils/builder-editor';
import { useApiError } from '@app/composables/use-api-error';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { apiErrorBodyOf } from '@app/utils/api-error';
import { builderStandardPage } from '@app/utils/builder-anchor';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import {
  builderPageSettingFields,
  builderPageSettingsHold,
  builderPageSettingValue,
  builderProblemPageSetting,
  setBuilderPageSetting,
  setBuilderPageTrail,
} from '@app/utils/builder-page-settings';
import { sameWorkingCopy } from '@app/utils/builder-working-copy';
import { MESSAGES } from './page-settings.i18n';

@Component({
  selector: 'app-builder-page-settings',
  imports: [UiButton, UiFormField, UiInput, UiModal, UiSlot, UiSwitch, UiTextarea],
  host: { 'data-host': '' },
  templateUrl: './page-settings.html',
})
export class BuilderPageSettings {
  protected readonly BUILDER_TEXTAREA_MIN_LENGTH = BUILDER_TEXTAREA_MIN_LENGTH;

  private readonly startAgainStateRef = viewChild<ElementRef<HTMLElement>>('startAgainStateRef');
  private readonly startAgainState = computed(() => this.startAgainStateRef()?.nativeElement);

  /**
   * The open page's own settings, edited in the settings pane: its title,
   * description and keywords for search engines, and its main heading where
   * its body draws the store's name in its place (`builderPageSettingFields`);
   * whether its trail stands at its top;
   * the way back to the standard page, and the deletion of a page the store made
   * (`builderPageSettingsHold`).
   * Each is written per language like a translatable setting of a section:
   * the draft's in the default language, a translation in another, which
   * falls back to the draft's. Every change goes through the editor store, so
   * it is undone, saved and checked like any other.
   */
  protected readonly i18n = useStoreI18n('components/Builder/PageSettings', MESSAGES);

  protected readonly builderLabels = useBuilderLabels();
  protected readonly store = useBuilderEditorStore();
  private readonly tenantStore = useTenantStore();
  private readonly autosave = useBuilderAutosaveStore();
  private readonly builderEditorView = useBuilderEditorView();
  private readonly apiError = useApiError();
  protected readonly document = computed(() =>
    this.builderEditorView.documentKey() ? this.store.opened()[this.builderEditorView.documentKey()] : undefined,
  );
  protected readonly fields = computed(() =>
    this.builderEditorView.documentKey() ? builderPageSettingFields(this.builderEditorView.documentKey()) : [],
  );

  /** The language written to, when it is not the draft's. */
  private readonly translating = computed(() =>
    this.builderEditorView.locale() === DEFAULT_LOCALE ? undefined : this.builderEditorView.locale(),
  );

  /** A setting's text in the language being edited, and the draft's it falls back to. */
  protected readonly valueOf = (key: string): string =>
    this.document() ? builderPageSettingValue(this.document()!.copy, key, this.translating()) : '';

  protected readonly fallbackOf = (key: string): string | undefined =>
    this.translating() && this.document()
      ? builderPageSettingValue(this.document()!.copy, key) || undefined
      : undefined;

  /** What is wrong with a setting: too long here, or refused by the last save (`/settings/<key>`, or its translation). */
  protected readonly errors = computed(() => {
    const byKey = new Map<string, string>();
    for (const field of this.fields()) {
      if (field.maxLength !== undefined && this.valueOf(field.key).length > field.maxLength)
        byKey.set(field.key, this.i18n.t('tooLong'));
    }
    const key = this.builderEditorView.documentKey();
    for (const problem of key ? (this.autosave.saves()[key]?.problems ?? []) : []) {
      const setting = builderProblemPageSetting(problem.path, this.translating());
      if (setting && !byKey.has(setting)) byKey.set(setting, problem.message);
    }
    return byKey;
  });

  /** What there is to show, which the outline's button goes by too. */
  protected readonly holds = computed(() =>
    builderPageSettingsHold(this.builderEditorView.documentKey(), this.store.canEdit(), this.tenantStore.schemaName()),
  );

  /** Whether the page's trail is left out of its top, which is no text of a language. */
  protected readonly trailHidden = computed(() => this.document()?.copy.draft.settings?.hideTrail === true);

  /** Only a page the store made can be deleted, by who may edit; a page type or a group cannot. */
  protected readonly deletable = computed(() => this.holds().deletion && this.document() !== undefined);

  protected readonly confirming = signal(false);
  protected readonly deleting = signal(false);

  /** The page as a store that never built it has it, for a page with a working part of its own (`builderStandardPage`). */
  protected readonly standard = computed(() =>
    this.holds().standard
      ? builderStandardPage(this.builderEditorView.documentKey(), builderEditorBlocks, this.tenantStore.schemaName())
      : undefined,
  );

  protected readonly isStandard = computed(() =>
    Boolean(this.standard() && this.document() && sameWorkingCopy(this.standard()!, this.document()!.copy)),
  );
  protected readonly startingAgain = signal(false);
  private startedAgain = false;

  protected hideTrail(hidden: boolean): void {
    if (this.builderEditorView.documentKey() && this.document())
      this.store.change(this.builderEditorView.documentKey(), setBuilderPageTrail(this.document()!.copy, hidden));
  }

  /**
   * Deletes the open page, then opens the home page in its place. Pending saves
   * go first, so the revision sent is the one Django holds; a save Django
   * refused does not stop the delete, which does not need the unsaved change.
   * A page someone saved since is a 409 handed to the conflict dialog.
   */
  protected async remove(): Promise<void> {
    const key = this.builderEditorView.documentKey();
    if (!key) return;
    this.deleting.set(true);
    try {
      await this.autosave.settle([key]);
      await this.store.deletePage(key);
      this.confirming.set(false);
      await this.builderEditorView.openDocument(BUILDER_EDITOR_HOME_DOCUMENT, { replace: true });
    } catch (error) {
      const body = apiErrorBodyOf(error);
      if (body?.code === 'revision_conflict' && this.autosave.reportConflict(key, body)) {
        this.confirming.set(false);
        return;
      }
      const linking = builderLinkingDocuments(error);
      const reason = linking
        ? this.i18n.t('delete.inUse', { documents: linking.map(this.builderLabels.documentLabel).join(', ') })
        : builderRefusalOf(error);
      this.apiError.notify('builder:delete_page', error, { title: this.i18n.t('delete.failed'), reason });
    } finally {
      this.deleting.set(false);
    }
  }

  /** Puts the standard page in the draft: a change like any other, so undo brings back what was there. */
  protected startAgain(): void {
    if (this.builderEditorView.documentKey() && this.standard())
      this.store.change(this.builderEditorView.documentKey(), this.standard()!);
    this.startedAgain = true;
    this.startingAgain.set(false);
  }

  protected readonly onStartAgainClosed = (event: Event): void => {
    if (!this.startedAgain) return;
    this.startedAgain = false;
    event.preventDefault();
    this.startAgainState()?.focus();
  };

  protected update(key: string, value: string): void {
    const current = this.document();
    if (!current || !this.builderEditorView.documentKey()) return;
    this.store.change(
      this.builderEditorView.documentKey(),
      setBuilderPageSetting(current.copy, key, value, this.translating()),
      {
        coalesce: `${this.builderEditorView.locale()}/${BUILDER_DOCUMENT_NODE_ID}/${key}`,
      },
    );
  }
}
