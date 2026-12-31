import { Component, computed, signal } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiModal } from '@ui/modal/modal';
import { UiPopover } from '@ui/popover/popover';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { useBuilderSelection } from '@app/composables/use-builder-selection';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderLibraryStore } from '@app/stores/builder-library';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderBlockType, findBuilderNode } from '@app/utils/builder-outline';
import { builderNodePosition } from '@app/utils/builder-working-copy';
import { MESSAGES } from './node-actions.i18n';

@Component({
  selector: 'app-builder-node-actions',
  imports: [UiButton, UiModal, UiPopover, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './node-actions.html',
})
export class BuilderNodeActions {
  protected readonly i18n = useStoreI18n('components/Builder/NodeActions', MESSAGES);
  protected readonly store = useBuilderEditorStore();
  protected readonly assistant = useBuilderAssistantStore();
  protected readonly builderSelection = useBuilderSelection();
  private readonly library = useBuilderLibraryStore();

  /** Whether the selected node takes blocks of its own. */
  protected readonly takesBlocks = computed(() => {
    const current = this.builderSelection.selection();
    const document = current && this.store.opened()[current.documentKey];
    const node = current && document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined;
    return Boolean(node && builderEditorBlocks.get(builderBlockType(node))?.children.allowed.length);
  });

  protected readonly confirmingRemove = signal(false);

  /** Opens the library to add a node right after the selected one, beside it. */
  protected addBelow(): void {
    const current = this.builderSelection.selection();
    const document = current && this.store.opened()[current.documentKey];
    const position = current && document ? builderNodePosition(document.copy, current.nodeId) : undefined;
    if (current && position) this.library.open(current.documentKey, { ...position, index: position.index + 1 });
  }

  /** Opens the library to add a block at the end of the selected node. */
  protected addInside(): void {
    const current = this.builderSelection.selection();
    const document = current && this.store.opened()[current.documentKey];
    const node = current && document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined;
    if (current && node)
      this.library.open(current.documentKey, { parentId: current.nodeId, index: node.blockOrder?.length ?? 0 });
  }

  protected async confirmRemove(): Promise<void> {
    this.confirmingRemove.set(false);
    await this.builderSelection.remove();
  }
}
