import { Component, computed, input, model, output } from '@angular/core';
import { TimeText } from '@core/time-text';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiModal } from '@ui/modal/modal';
import type { BuilderWorkingCopy } from '@shared/types/builder-editor';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { BuilderCanvas } from './canvas';
import { MESSAGES } from './version-preview.i18n';

/** The body fills the panel edge to edge. */
const modalUi = { body: 'min-h-0 overflow-hidden p-0 sm:p-0' };

@Component({
  selector: 'app-builder-version-preview',
  imports: [BuilderCanvas, TimeText, UiButton, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './version-preview.html',
})
export class BuilderVersionPreview {
  /** The page being edited, which the preview draws. */
  readonly pageKey = input.required<string>();

  /** The document the version is of: that page, one of its section groups or the theme. */
  readonly documentKey = input.required<string>();

  /** What the version is called in the list, e.g. "Published version 4". */
  readonly title = input.required<string>();

  /** When it was kept. */
  readonly at = input.required<string>();

  /** The version's content, as a copy the canvas can draw. */
  readonly copy = input.required<BuilderWorkingCopy>();

  /** Whether this staff member may put it back. */
  readonly canRestore = input.required<boolean>();

  readonly open = model.required<boolean>();

  readonly restore = output<void>();

  protected readonly modalUi = modalUi;

  protected readonly i18n = useStoreI18n('components/Builder/VersionPreview', MESSAGES);
  protected readonly builderLabels = useBuilderLabels();

  /** What the canvas draws in place of the document the version is of. */
  protected readonly preview = computed(() => ({ key: this.documentKey(), copy: this.copy() }));
}
