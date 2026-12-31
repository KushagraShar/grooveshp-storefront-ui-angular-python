import { Component, computed } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { BUILDER_EDITOR_GROUPS_BELOW_PAGE } from '@shared/constants/builder-editor';
import type { BuilderEditorGroup } from '@shared/types/builder-editor';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderLibraryStore } from '@app/stores/builder-library';
import { useTenantStore } from '@app/stores/tenant';
import { builderPageSettingsHold } from '@app/utils/builder-page-settings';
import { BuilderOutlineTree } from './outline-tree';
import { MESSAGES } from './outline.i18n';

@Component({
  selector: 'app-builder-outline',
  imports: [BuilderOutlineTree, UiButton, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './outline.html',
})
export class BuilderOutline {
  protected readonly i18n = useStoreI18n('components/Builder/Outline', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  protected readonly store = useBuilderEditorStore();
  private readonly tenantStore = useTenantStore();
  protected readonly builderEditorView = useBuilderEditorView();

  /** The trees, top to bottom as the storefront draws them: the groups above the page, the page, the groups below it. */
  protected readonly trees = computed(() => {
    const group = ({ group, key }: { group: BuilderEditorGroup; key: string }) => ({
      key,
      label: this.builderLabels.groupLabel(group),
    });
    const below = (entry: { group: BuilderEditorGroup }) => BUILDER_EDITOR_GROUPS_BELOW_PAGE.includes(entry.group);
    return [
      ...this.store
        .groups()
        .filter((entry) => !below(entry))
        .map(group),
      { key: this.builderEditorView.documentKey(), label: this.i18n.t('page') },
      ...this.store.groups().filter(below).map(group),
    ];
  });

  private readonly library = useBuilderLibraryStore();

  /** What the open page's settings hold, as their button says it; `undefined` for a page with none. */
  protected readonly pageSettings = computed(() => {
    const { texts, trail, standard } = builderPageSettingsHold(
      this.builderEditorView.documentKey(),
      this.store.canEdit(),
      this.tenantStore.schemaName(),
    );
    if (texts) return standard ? this.i18n.t('pageSettings.textsAndStandard') : this.i18n.t('pageSettings.texts');
    if (trail) return standard ? this.i18n.t('pageSettings.trailAndStandard') : this.i18n.t('pageSettings.trail');
    return standard ? this.i18n.t('pageSettings.standard') : undefined;
  });

  /** Opens the library to add a section at the end of the document `key`. */
  protected addSection(key: string): void {
    this.library.open(key, { index: this.store.opened()[key]?.copy.draft.order.length ?? 0 });
  }
}
