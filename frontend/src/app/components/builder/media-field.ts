import { Component, computed, input, output, signal } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { Asset } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useLazyApi } from '@app/composables/use-api';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { describeApiError } from '@app/utils/api-error';
import { builderMediaName } from '@app/utils/builder-media';
import { MESSAGES } from './media-field.i18n';
import { BuilderMediaPicker } from './media-picker';

@Component({
  selector: 'app-builder-media-field',
  imports: [BuilderMediaPicker, ImgWithFallback, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './media-field.html',
})
export class BuilderMediaField {
  /** The asset id stored, or none yet. Not required: the lookup is set up with it before the inputs are there. */
  readonly value = input<unknown>();

  /** The setting's name, for the controls' accessible names. */
  readonly label = input.required<string>();

  /** Whether the image may be cleared: a setting that may be left empty. */
  readonly clearable = input.required<boolean>();

  readonly disabled = input.required<boolean>();

  /** The id of the image chosen, or `undefined` once it is cleared. */
  readonly update = output<number | undefined>();

  protected readonly i18n = useStoreI18n('components/Builder/MediaField', MESSAGES);
  protected readonly open = signal(false);
  protected readonly id = computed(() => {
    const value = this.value();
    return typeof value === 'number' ? value : undefined;
  });

  // The chosen image: a setting holds only its id.
  protected readonly lazyApi = useLazyApi(() => `/api/builder/media/${this.id()}`, {
    enabled: computed(() => this.id() !== undefined),
  });

  /** Whether the library no longer has the image: the page shows that block without one. */
  protected readonly unavailable = computed(() => this.id() !== undefined && this.lazyApi.error()?.status === 404);

  /** Why the image could not be read, when the library did not simply say it is gone. */
  protected readonly failure = computed(() =>
    this.id() !== undefined && this.lazyApi.error() && !this.unavailable()
      ? describeApiError(this.lazyApi.error()!, { fallback: this.i18n.t('unreadable') }).description
      : undefined,
  );

  protected readonly name = computed(() =>
    this.lazyApi.data() ? builderMediaName(this.lazyApi.data()!.path) : this.i18n.t('image', { id: this.id() }),
  );

  /** The library deleted an image: if the setting holds it, it holds nothing (publishing would be refused). */
  protected forget(removed: number): void {
    if (removed === this.id()) this.update.emit(undefined);
  }

  // The lookup follows the setting: once the new id comes back as `value`, its address changes and it asks.
  protected choose(chosen: Asset): void {
    this.update.emit(chosen.id);
  }
}
