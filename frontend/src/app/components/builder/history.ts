import { Component, computed } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import type { BuilderSaveState } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { MESSAGES } from './history.i18n';

/**
 * The icon of each save state, and its colour. The colour goes on the icon
 * only: the semantic colours are fills, too light to be text.
 */
const STATUS: Record<BuilderSaveState, { icon: string; tone: string }> = {
  saved: { icon: 'i-lucide-check', tone: 'text-success' },
  pending: { icon: 'i-lucide-circle-dot', tone: 'text-muted' },
  saving: { icon: 'i-lucide-loader-circle', tone: 'text-muted' },
  retrying: { icon: 'i-lucide-cloud-off', tone: 'text-warning' },
  conflict: { icon: 'i-lucide-users', tone: 'text-error' },
  invalid: { icon: 'i-lucide-circle-alert', tone: 'text-error' },
  signedOut: { icon: 'i-lucide-log-out', tone: 'text-error' },
  failed: { icon: 'i-lucide-circle-alert', tone: 'text-error' },
};

@Component({
  selector: 'app-builder-history',
  imports: [UiButton, UiIcon, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './history.html',
})
export class BuilderHistory {
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Builder/History', MESSAGES);
  protected readonly store = useBuilderEditorStore();
  protected readonly autosave = useBuilderAutosaveStore();
  protected readonly status = computed(() => STATUS[this.autosave.overall()]);
}
