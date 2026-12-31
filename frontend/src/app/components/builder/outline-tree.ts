import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import type { SortableEvent } from 'sortablejs';
import { usePreferredReducedMotion } from '@core/browser';
import { insertNodeAt, useSortable } from '@core/sortable';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiTree } from '@ui/tree/tree';
import type { TreeItem } from '@ui/tree/tree-item';
import { BUILDER_OUTLINE_DRAG_ANIMATION_MS } from '@shared/constants/builder-editor';
import { builderDocumentKey, parseBuilderDocumentKey } from '@shared/utils/builder-editor';
import { phoneMenuFollowsHeader } from '@shared/utils/standard-header';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import {
  builderOutline,
  builderOutlineDrag,
  builderOutlineDropIndex,
  builderProblemNodeId,
  parseBuilderNodeRef,
} from '@app/utils/builder-outline';
import type { BuilderOutlineDrag, BuilderOutlineNode } from '@app/utils/builder-outline';
import { MESSAGES } from './outline-tree.i18n';

/** One row of the outline, as `ui-tree` takes it. */
interface OutlineItem extends TreeItem {
  id: string;
  label: string;
  icon: string;
  /** The block's own name, when the row is named by the node's title instead. */
  blockName?: string;
  /** A static part of its section: it has no drag handle. */
  part: boolean;
  /** The page's working part: it can only be moved. */
  anchor: boolean;
  staysFirst: boolean;
  hidden: boolean;
  /** Django refused the last save because of this node. */
  problem: boolean;
  /** The assistant is working on this node. */
  assistant: boolean;
  children?: OutlineItem[];
  /** Folded away while a sibling is dragged, and how far a deep row stands in. */
  ui?: { item?: string; link?: string };
}

/**
 * How far in a row stands from the sixth level on: half a step more than the
 * one above it, over the whole step (24 px) the tree takes itself, which would
 * leave a name 47 px at the eighth. The levels above keep the tree's own.
 */
const DEEP_ROWS: Readonly<Record<number, string>> = { 5: 'ps-28.5!', 6: 'ps-30.5!', 7: 'ps-32.5!' };

/** A section of the page, and a block inside one. */
const SECTION_ICON = 'i-lucide-panel-top';

const BLOCK_ICON = 'i-lucide-square-dot';

/** A static part: a fixed piece of its section. */
const PART_ICON = 'i-lucide-pin';

/** The attribute of a row's drag handle, which names the row's node (`builderNodeRef`). */
const HANDLE = 'data-builder-drag';

@Component({
  selector: 'app-builder-outline-tree',
  imports: [UiBadge, UiIcon, UiSlot, UiTree],
  host: { 'data-host': '' },
  styleUrl: './outline-tree.css',
  templateUrl: './outline-tree.html',
})
export class BuilderOutlineTree {
  readonly documentKey = input.required<string>();

  /** What the tree is called: its section's heading. */
  readonly label = input.required<string>();

  private readonly containerRef = viewChild<ElementRef<HTMLElement>>('containerRef');
  private readonly container = computed(() => this.containerRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Builder/OutlineTree', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  protected readonly store = useBuilderEditorStore();
  private readonly autosave = useBuilderAutosaveStore();
  protected readonly builderEditorView = useBuilderEditorView();
  private readonly assistant = useBuilderAssistantStore();
  private readonly tenantStore = useTenantStore();

  private readonly nodes = computed(() => {
    const document = this.store.opened()[this.documentKey()];
    return document
      ? builderOutline(this.documentKey(), document.copy.draft, builderEditorBlocks, this.tenantStore.schemaName())
      : [];
  });

  /** What the row being dragged may do, while one is. */
  private readonly drag = signal<(BuilderOutlineDrag & { ref: string }) | undefined>(undefined);

  /** The phone's menu, which has no working part: without one of the store's own a phone lists the header's links, or the design's (`phoneMenuFollowsHeader`). */
  private readonly PHONE_MENU = builderDocumentKey('group', 'mobile');

  /** What a document without a section says. */
  protected readonly emptyLine = computed(() => {
    if (this.documentKey() !== this.PHONE_MENU) return 'empty';
    return phoneMenuFollowsHeader(this.tenantStore.schemaName()) ? 'phoneFollows' : 'phoneOwn';
  });

  /** Whether the document is a section group, whose working part is every page's. */
  protected readonly everyPage = computed(() => parseBuilderDocumentKey(this.documentKey()).kind === 'group');

  /** The node the assistant is working on in this document, while it does. */
  private readonly assistantNode = computed(() =>
    this.assistant.working()?.documentKey === this.documentKey() ? this.assistant.working()!.nodeId : null,
  );

  protected readonly items = computed(() => {
    const problems = new Set(
      (this.autosave.saves()[this.documentKey()]?.problems ?? []).flatMap(
        ({ path }) => builderProblemNodeId(path) ?? [],
      ),
    );
    return this.nodes().map((node) => this.toItem(node, problems));
  });

  private readonly list = () => this.container()?.querySelector<HTMLElement>('[role="tree"]') ?? null;
  private readonly refOf = (row: Element | null | undefined) =>
    row?.querySelector(`[${HANDLE}]`)?.getAttribute(HANDLE) ?? undefined;
  private readonly reducedMotion = usePreferredReducedMotion();
  private readonly animation = () => (this.reducedMotion() === 'reduce' ? 0 : BUILDER_OUTLINE_DRAG_ANIMATION_MS);

  private readonly sortable = useSortable(this.list, {
    handle: `[${HANDLE}]`,
    draggable: 'li',
    // The pointer's own drag, not the browser's: the same on every browser and
    // on touch, and the dragged row's image is drawn above the drawer it is in.
    forceFallback: true,
    fallbackOnBody: true,
    // The row's image is a list item on its own in <body>: no list marker.
    fallbackClass: 'list-none',
    animation: this.animation(),
    // Where the row will land: an empty slot in the list (one class name: Sortable adds it as is).
    ghostClass: 'builder-drag-slot',
    onStart: (event: SortableEvent) => {
      const ref = this.refOf(event.item);
      const found = ref ? builderOutlineDrag(this.nodes(), ref) : undefined;
      this.drag.set(ref && found ? { ...found, ref } : undefined);
    },
    onMove: (event: { related: Element }) => {
      const beside = this.refOf(event.related);
      return Boolean(beside && this.drag()?.siblings.includes(beside));
    },
    onUpdate: (event: SortableEvent) => {
      const current = this.drag();
      const order = [...event.from.children].map(this.refOf);
      event.item.remove();
      // Sortable moved the row in the page; it goes back, and the outline is
      // drawn again from the document once the move changes it.
      insertNodeAt(event.from, event.item, event.oldIndex!);
      const parsed = current && parseBuilderNodeRef(current.ref);
      if (current && parsed)
        this.store.move(
          parsed.documentKey,
          parsed.nodeId,
          builderOutlineDropIndex(
            current,
            current.ref,
            order.filter((ref) => ref !== undefined),
          ),
        );
    },
    onEnd: () => {
      this.drag.set(undefined);
    },
  });

  constructor() {
    watch(this.reducedMotion, () => this.sortable.option('animation', this.animation()));
  }

  private toItem(node: BuilderOutlineNode, problems: ReadonlySet<string>, depth = 0): OutlineItem {
    return {
      id: node.ref,
      label:
        node.slot !== undefined
          ? this.builderLabels.partLabel(node.slot)
          : (node.title ?? this.builderLabels.blockLabel(node.blockType)),
      icon: node.slot !== undefined ? PART_ICON : depth === 0 ? SECTION_ICON : BLOCK_ICON,
      ...(node.slot === undefined &&
        node.title !== undefined && { blockName: this.builderLabels.blockLabel(node.blockType) }),
      part: node.slot !== undefined,
      anchor: node.anchor === true,
      staysFirst: node.staysFirst === true,
      hidden: node.hidden,
      problem: problems.has(node.nodeId),
      assistant: node.nodeId === this.assistantNode(),
      ...(node.children.length > 0 && {
        children: node.children.map((child) => this.toItem(child, problems, depth + 1)),
      }),
      ui: {
        ...(this.drag()?.folded.has(node.ref) && { item: 'hidden' }),
        ...(DEEP_ROWS[depth] && { link: DEEP_ROWS[depth] }),
      },
    };
  }

  protected find(list: readonly OutlineItem[], id: string): OutlineItem | undefined {
    for (const item of list) {
      const found = item.id === id ? item : this.find(item.children ?? [], id);
      if (found) return found;
    }
    return undefined;
  }

  /** The rows that hold the selected one, opened so it is in view. */
  protected ancestorsOf(list: readonly OutlineItem[], id: string): string[] {
    for (const item of list) {
      if (item.id === id) return [];
      const below = this.ancestorsOf(item.children ?? [], id);
      if (below.length > 0 || item.children?.some((child) => child.id === id)) return [item.id, ...below];
    }
    return [];
  }

  /** A press on the row that is selected takes it out for the tree: here it is the same one, picked once more. */
  protected onSelect(item: TreeItem | undefined): void {
    const id = item ? this.idOf(item) : this.builderEditorView.selected();
    if (id) void this.builderEditorView.select(id);
  }

  /** The tree hands its rows back as it knows them: here each is an `OutlineItem`. */
  protected readonly idOf = (item: TreeItem) => (item as OutlineItem).id;
}
