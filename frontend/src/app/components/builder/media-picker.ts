import { Component, computed, input, model, output, signal } from '@angular/core';
import { useId } from '@core/id';
import { debouncedSignal, deepSignal, watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { UiFileUpload } from '@ui/file-upload/file-upload';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiPagination } from '@ui/pagination/pagination';
import { useToast } from '@ui/toast/use-toast';
import { BUILDER_LINK_SEARCH_DELAY_MS, BUILDER_MEDIA_PAGE_SIZE } from '@shared/constants/builder-editor';
import type { Asset, AssetStored } from '@shared/openapi/types.gen';
import { zBuilderMediaInUse } from '@shared/openapi/zod.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useLazyApi } from '@app/composables/use-api';
import { useApiError } from '@app/composables/use-api-error';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { usePageHold } from '@app/composables/use-page-hold';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { $api } from '@app/utils/api';
import { builderMediaName } from '@app/utils/builder-media';
import { toUiLocales } from '@app/utils/ui-locales';
import { MESSAGES } from './media-picker.i18n';

@Component({
  selector: 'app-builder-media-picker',
  imports: [
    ImgWithFallback,
    UiButton,
    UiEmpty,
    UiFileUpload,
    UiFormField,
    UiIcon,
    UiInput,
    UiModal,
    UiPagination,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './media-picker.html',
})
export class BuilderMediaPicker {
  /** The asset id the setting holds now, marked in the library. */
  readonly selected = input.required<number | undefined>();

  readonly open = model.required<boolean>();

  /** The image to use: the library's own record of it, alt text included. */
  readonly picked = output<Asset>();

  /** An image was deleted from the library: a setting that holds it holds nothing now. */
  readonly remove = output<number>();

  protected readonly builderMediaName = builderMediaName;
  protected readonly BUILDER_MEDIA_PAGE_SIZE = BUILDER_MEDIA_PAGE_SIZE;
  protected readonly DEFAULT_LOCALE = DEFAULT_LOCALE;

  protected readonly i18n = useStoreI18n('components/Builder/MediaPicker', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  protected readonly builderLabels = useBuilderLabels();
  protected readonly searchTerm = signal('');
  protected readonly search = debouncedSignal(
    computed(() => this.searchTerm().trim()),
    BUILDER_LINK_SEARCH_DELAY_MS,
  );
  protected readonly page = signal(1);

  // Its own key: pickers of one page share a call site and a query, and a shared key would keep the first one's `enabled`.
  protected readonly lazyApi = useLazyApi('/api/builder/media', {
    key: `builder-media-library-${useId()}`,
    query: computed(() => ({
      page: this.page(),
      pageSize: BUILDER_MEDIA_PAGE_SIZE,
      ...(this.search() && { search: this.search() }),
    })),
    enabled: this.open,
  });

  /** The image being looked at, and the alt text being written for it, by language. */
  protected readonly current = signal<Asset | undefined>(undefined);

  protected readonly alt = deepSignal<Record<string, string>>({});
  protected readonly busy = signal(false);
  protected readonly confirmingDelete = signal(false);
  protected readonly languages = computed(() => (this.current() ? toUiLocales(Object.keys(this.current()!.alt)) : []));
  protected readonly altChanged = computed(
    () =>
      this.current() !== undefined &&
      Object.entries(this.alt()).some(([code, text]) => text !== this.current()!.alt[code]),
  );

  constructor() {
    watch(this.search, () => {
      this.page.set(1);
    });
    // Django answers 404 past the end of the list, whatever emptied the last page: a deletion, an edit that left the search, another member of staff.
    watch(this.lazyApi.error, (failure) => {
      if (failure?.status === 404 && this.page() > 1) this.page.update((current) => current - 1);
    });
    usePageHold().holdWhile(() => this.busy());
    watch(this.current, (asset) => {
      this.alt.set({ ...asset?.alt });
      this.confirmingDelete.set(false);
    });
    // `enabled` only blocks a fetch; opening is what asks for the library, afresh each time from its first page (an upload elsewhere shows).
    watch(this.open, (isOpen) => {
      if (!isOpen) {
        this.current.set(undefined);
        return;
      }
      // A new page is itself a new question; the same page is asked again.
      if (this.page() === 1) void this.lazyApi.refresh();
      else this.page.set(1);
    });
  }

  protected async upload(file: unknown): Promise<void> {
    if (!(file instanceof File)) return;
    const body = new FormData();
    body.append('file', file);
    this.busy.set(true);
    try {
      const stored = await $api<AssetStored>('/api/builder/media', { method: 'POST', body });
      this.current.set(stored);
      await this.lazyApi.refresh();
      if (stored.duplicate)
        this.toast.add({ title: this.i18n.t('duplicate'), icon: 'i-lucide-copy', color: 'neutral' });
    } catch (error) {
      this.apiError.notify('builder:media-upload', error, {
        title: this.i18n.t('uploadFailed'),
        fallback: this.i18n.t('tryAgain'),
      });
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveAlt(): Promise<void> {
    if (!this.current()) return;
    this.busy.set(true);
    try {
      this.current.set(
        await $api<Asset>(`/api/builder/media/${this.current()!.id}`, { method: 'PATCH', body: { alt: this.alt() } }),
      );
      await this.lazyApi.refresh();
      this.toast.add({ title: this.i18n.t('saved'), icon: 'i-lucide-check', color: 'success' });
    } catch (error) {
      this.apiError.notify('builder:media-alt', error, {
        title: this.i18n.t('saveFailed'),
        fallback: this.i18n.t('tryAgain'),
      });
    } finally {
      this.busy.set(false);
    }
  }

  protected async removeNow(): Promise<void> {
    if (!this.current()) return;
    this.busy.set(true);
    try {
      const { id } = this.current()!;
      await $api(`/api/builder/media/${id}`, { method: 'DELETE' });
      this.current.set(undefined);
      this.remove.emit(id);
      await this.lazyApi.refresh();
    } catch (error) {
      // A published page still uses it: Django names the documents, and the editor says which.
      const inUse = zBuilderMediaInUse.safeParse((error as { data?: unknown }).data);
      if (inUse.success) {
        this.toast.add({
          id: 'builder:media-delete',
          title: this.i18n.t('inUse'),
          description: inUse.data.usedBy.map(this.builderLabels.documentLabel).join(', '),
          color: 'warning',
          icon: 'i-lucide-triangle-alert',
        });
      } else {
        this.apiError.notify('builder:media-delete', error, {
          title: this.i18n.t('deleteFailed'),
          fallback: this.i18n.t('tryAgain'),
        });
      }
      this.confirmingDelete.set(false);
    } finally {
      this.busy.set(false);
    }
  }

  protected use(): void {
    if (!this.current()) return;
    this.picked.emit(this.current()!);
    this.open.set(false);
  }
}
