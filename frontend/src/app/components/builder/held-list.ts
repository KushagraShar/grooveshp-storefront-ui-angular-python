import { Component, computed, input } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { staticSlotOf } from '@shared/builder/static-parts';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';
import { storeFeatureOn } from '@shared/utils/store-feature';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { builderPresetText, useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderLibraryStore } from '@app/stores/builder-library';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderPresetNode } from '@app/utils/builder-library';
import { builderBlockType, builderNodeRef, findBuilderNode } from '@app/utils/builder-outline';
import { builderLibraryOffers, builderNodeSiblings, insertNode } from '@app/utils/builder-working-copy';
import { MESSAGES } from './held-list.i18n';

/**
 * What a node holds, inside its own form: a card's elements, the logos of a
 * row, in order, to open, move and add. They are the nodes the outline shows,
 * so this list stores nothing of its own, and a text keeps its translations
 * wherever its node is moved. The parts a node always has are in it too, to be
 * opened.
 */
@Component({
  selector: 'app-builder-held-list',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './held-list.html',
})
export class BuilderHeldList {
  readonly documentKey = input.required<string>();
  readonly nodeId = input.required<string>();

  protected readonly i18n = useStoreI18n('components/Builder/HeldList', MESSAGES);
  protected readonly store = useBuilderEditorStore();
  private readonly library = useBuilderLibraryStore();
  private readonly tenantStore = useTenantStore();
  private readonly builderEditorView = useBuilderEditorView();
  protected readonly builderLabels = useBuilderLabels();
  private readonly copy = computed(() => this.store.opened()[this.documentKey()]?.copy);
  private readonly node = computed(() => this.copy() && findBuilderNode(this.copy()!.draft, this.nodeId()));
  protected readonly definition = computed(
    () => this.node() && builderEditorBlocks.get(builderBlockType(this.node()!)),
  );

  protected readonly held = computed(() =>
    (this.node()?.blockOrder ?? []).map((id) => {
      const slot = staticSlotOf(this.definition()!, this.nodeId(), id);
      const child = this.node()!.blocks![id]!;
      return {
        id,
        fixed: slot !== undefined,
        label: slot === undefined ? this.builderLabels.nodeLabel(child) : this.builderLabels.partLabel(slot),
      };
    }),
  );

  protected readonly moving = computed(() => this.held().filter(({ fixed }) => !fixed));
  protected readonly fixed = computed(() => this.held().filter(({ fixed }) => fixed));

  /** What may be added here now, by the library's own rule. */
  protected readonly offers = computed(() =>
    this.copy()
      ? builderLibraryOffers(
          this.copy()!,
          this.documentKey(),
          { parentId: this.nodeId() },
          builderEditorBlocks,
          (feature) => storeFeatureOn(this.tenantStore.config(), feature),
        )
      : [],
  );

  protected readonly full = computed(() => this.offers().every(({ refusal }) => refusal !== undefined));

  /** The one type a list of items takes: added at once, with nothing to choose. */
  protected readonly only = computed(() => (this.offers().length === 1 ? this.offers()[0]!.definition : undefined));

  private readonly end = computed(() => ({ parentId: this.nodeId(), index: this.node()?.blockOrder?.length ?? 0 }));
  protected readonly open = (id: string) => this.builderEditorView.select(builderNodeRef(this.documentKey(), id));

  protected add(): void {
    if (!this.copy() || !this.store.canEdit()) return;
    if (!this.only()) return this.library.open(this.documentKey(), this.end());
    const id = crypto.randomUUID();
    this.store.change(
      this.documentKey(),
      insertNode(
        this.copy()!,
        this.end(),
        id,
        builderPresetNode(this.only()!, BUILDER_DEFAULT_PRESET, builderEditorBlocks, builderPresetText, id, () =>
          crypto.randomUUID(),
        ),
      ),
    );
  }

  protected move(id: string, delta: -1 | 1): void {
    const order = this.copy() && builderNodeSiblings(this.copy()!, id);
    const neighbour = this.moving()[this.moving().findIndex((child) => child.id === id) + delta];
    if (order && neighbour) this.store.move(this.documentKey(), id, order.indexOf(neighbour.id));
  }
}
