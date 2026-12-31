import { Component, computed, signal } from '@angular/core';
import { entriesOf } from '@core/collections';
import { onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { watch, writableComputed } from '@core/reactivity';
import { TimeText } from '@core/time-text';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInputTags } from '@ui/input-tags/input-tags';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTabs } from '@ui/tabs/tabs';
import { UiTextarea } from '@ui/textarea/textarea';
import { useToast } from '@ui/toast/use-toast';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { BrandGuide, BrandGuideHistoryEntry, BrandGuideLanguageRequest } from '@shared/openapi/types.gen';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderBrandGuideStore } from '@app/stores/builder-brand-guide';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import type { DescribedFieldError } from '@app/utils/api-error';
import { toUiLocales } from '@app/utils/ui-locales';
import { MESSAGES } from './brand-voice-panel.i18n';

/**
 * The store's brand voice panel in the page editor: form of address (governs
 * Greek copy), never-translate terms, per-language writing rules (about, tone,
 * avoid, examples) driven by Django's `limits` and `servedLanguages`, explicit
 * Save with optimistic concurrency (`If-Match` / 409 conflict modal), and
 * revision history with read-only snapshot preview and restore.
 */
@Component({
  selector: 'app-builder-brand-voice-panel',
  imports: [
    TimeText,
    UiAlert,
    UiBadge,
    UiButton,
    UiEmpty,
    UiFormField,
    UiInput,
    UiInputTags,
    UiModal,
    UiRadioGroup,
    UiSlot,
    UiTabs,
    UiTextarea,
    UiTooltip,
  ],
  host: { 'data-host': '' },
  templateUrl: './brand-voice-panel.html',
})
export class BuilderBrandVoicePanel {
  protected readonly String = String;
  protected readonly entriesOf = entriesOf;

  protected readonly i18n = useStoreI18n('components/Builder/BrandVoicePanel', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  private readonly editor = useBuilderEditorStore();
  protected readonly brandGuide = useBuilderBrandGuideStore();
  protected readonly disabled = computed(() => !this.editor.canEdit());
  protected readonly guide = computed(() => this.brandGuide.guide());
  protected readonly limits = computed(() => this.guide()?.limits);
  private readonly servedLanguages = computed(() => this.guide()?.servedLanguages ?? []);
  protected readonly activeLang = signal<string>('');
  protected readonly fieldErrors = signal<Record<string, string>>({});

  protected readonly formOfAddressItems = computed(() => [
    {
      value: 'formal' as const,
      label: this.i18n.t('formOfAddress.formal.label'),
      description: this.i18n.t('formOfAddress.formal.description'),
    },
    {
      value: 'informal' as const,
      label: this.i18n.t('formOfAddress.informal.label'),
      description: this.i18n.t('formOfAddress.informal.description'),
    },
  ]);

  protected readonly languageTabs = computed(() =>
    this.servedLanguages().map((code) => ({
      label: this.languageName(code),
      value: code,
    })),
  );

  protected readonly currentLanguage = computed(() => this.brandGuide.form.languages[this.activeLang()]);

  /** The field names the form draws an error under; Django's errors on any other name go to a toast. */
  private readonly shownFieldNames = computed(
    () =>
      new Set([
        'formOfAddress',
        'neverTranslate',
        ...this.servedLanguages().flatMap((code) =>
          ['about', 'tone', 'avoid', 'examples'].map((field) => `languages.${code}.${field}`),
        ),
      ]),
  );

  // Conflict modal
  protected readonly conflict = computed(() => this.brandGuide.conflict());

  protected readonly conflictWho = computed(() => this.conflict()?.updatedBy?.name ?? this.i18n.t('conflict.someone'));
  protected readonly reloadingConflict = signal(false);

  // History preview & restore
  protected readonly readingSnapshot = signal<number | undefined>(undefined);

  protected readonly previewEntry = signal<BrandGuideHistoryEntry | undefined>(undefined);
  protected readonly previewSnapshot = signal<BrandGuide | undefined>(undefined);

  protected readonly previewOpen = writableComputed({
    get: () => this.previewSnapshot() !== undefined,
    set: (value: boolean) => {
      if (!value) {
        this.previewSnapshot.set(undefined);
        this.previewEntry.set(undefined);
      }
    },
  });

  protected readonly restoringEntry = signal<BrandGuideHistoryEntry | undefined>(undefined);

  protected readonly restoreOpen = writableComputed({
    get: () => this.restoringEntry() !== undefined,
    set: (value: boolean) => {
      if (!value) this.restoringEntry.set(undefined);
    },
  });

  constructor() {
    watch(
      this.servedLanguages,
      (langs) => {
        if (!langs.includes(this.activeLang())) {
          this.activeLang.set(langs[0] ?? Object.keys(this.brandGuide.form.languages)[0] ?? '');
        }
      },
      { immediate: true },
    );
    onMounted(() => {
      void this.brandGuide.load();
      void this.brandGuide.loadHistory();
    });
  }

  protected languageName(code: string): string {
    return toUiLocales([code])[0]?.name ?? code.toUpperCase();
  }

  protected addExample(lang: string): void {
    const entry = this.brandGuide.form.languages[lang];
    if (!entry || !this.limits() || entry.examples.length >= this.limits()!.maxExamples) return;
    entry.examples.push('');
  }

  protected removeExample(lang: string, index: number): void {
    const entry = this.brandGuide.form.languages[lang];
    if (!entry) return;
    entry.examples.splice(index, 1);
  }

  protected clearFieldError(name: string): void {
    if (!Object.hasOwn(this.fieldErrors(), name)) return;
    const next = { ...this.fieldErrors() };
    Reflect.deleteProperty(next, name);
    this.fieldErrors.set(next);
  }

  private applyFieldErrors(errors: readonly DescribedFieldError[], error: unknown): void {
    const unplaced = errors.filter((entry) => !this.shownFieldNames().has(entry.name));
    if (unplaced.length > 0) {
      this.apiError.notify('builder:brand-guide-save', error, {
        title: this.i18n.t('saveFailed'),
        reason: unplaced.map((entry) => entry.message).join(' '),
      });
    }
    const map: Record<string, string> = {};
    for (const entry of errors) {
      map[entry.name] = map[entry.name] ? `${map[entry.name]} ${entry.message}` : entry.message;
    }
    this.fieldErrors.set(map);
    // If another served language has an error and the current tab has none, switch to it so the error is visible.
    const currentPrefix = `languages.${this.activeLang()}.`;
    const currentHasError = Object.keys(map).some((key) => key.startsWith(currentPrefix));
    if (!currentHasError) {
      const firstLangWithError = this.servedLanguages().find((code) =>
        Object.keys(map).some((key) => key.startsWith(`languages.${code}.`)),
      );
      if (firstLangWithError) this.activeLang.set(firstLangWithError);
    }
  }

  protected async save(): Promise<void> {
    if (this.disabled() || !this.guide() || !this.brandGuide.dirty()) return;
    this.fieldErrors.set({});
    const languagesPayload: Record<string, BrandGuideLanguageRequest> = {};
    for (const [code, entry] of Object.entries(this.brandGuide.form.languages)) {
      languagesPayload[code] = {
        about: entry.about,
        tone: entry.tone,
        avoid: entry.avoid,
        examples: entry.examples.filter((example) => example.trim() !== ''),
      };
    }
    const result = await this.brandGuide.save({
      formOfAddress: this.brandGuide.form.formOfAddress,
      neverTranslate: this.brandGuide.form.neverTranslate,
      languages: languagesPayload,
    });
    if (result.ok) {
      this.toast.add({ title: this.i18n.t('saved'), icon: 'i-lucide-check', color: 'success' });
      return;
    }
    if (result.kind === 'conflict') return;
    if (result.kind === 'validation') {
      this.applyFieldErrors(result.fieldErrors, result.error);
      return;
    }
    this.apiError.notify('builder:brand-guide-save', result.error, { title: this.i18n.t('saveFailed') });
  }

  protected async loadTheirs(): Promise<void> {
    this.reloadingConflict.set(true);
    try {
      await this.brandGuide.load({ replaceForm: true });
      this.fieldErrors.set({});
    } finally {
      this.reloadingConflict.set(false);
    }
  }

  protected async viewSnapshot(entry: BrandGuideHistoryEntry): Promise<void> {
    this.readingSnapshot.set(entry.id);
    try {
      this.previewSnapshot.set(await this.brandGuide.readSnapshot(entry.id));
      this.previewEntry.set(entry);
    } catch (error) {
      log.error({ action: 'builder:brand_guide_snapshot', id: entry.id, error });
      this.apiError.notify('builder:brand-guide-snapshot', error, { title: this.i18n.t('history.readFailed') });
    } finally {
      this.readingSnapshot.set(undefined);
    }
  }

  protected async confirmRestore(): Promise<void> {
    const entry = this.restoringEntry();
    if (!entry) return;
    const result = await this.brandGuide.restore(entry.id);
    if (result.ok) {
      this.fieldErrors.set({});
      this.toast.add({
        title: this.i18n.t('history.restored', { revision: entry.revision }),
        icon: 'i-lucide-undo-2',
        color: 'success',
      });
      this.restoringEntry.set(undefined);
      this.previewSnapshot.set(undefined);
      this.previewEntry.set(undefined);
      return;
    }
    if (result.kind === 'conflict') {
      this.restoringEntry.set(undefined);
      this.previewSnapshot.set(undefined);
      this.previewEntry.set(undefined);
      return;
    }
    this.apiError.notify('builder:brand-guide-restore', result.error, { title: this.i18n.t('history.restoreFailed') });
  }
}
