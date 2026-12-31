import { Component, computed, linkedSignal, signal } from '@angular/core';
import { watch, writableComputed } from '@core/reactivity';
import { UiCommandPalette } from '@ui/command-palette/command-palette';
import type { CommandPaletteItem } from '@ui/command-palette/command-palette';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiEmpty } from '@ui/empty/empty';
import { UiIcon } from '@ui/icon/icon';
import { UiModal } from '@ui/modal/modal';
import { DATA_LIMITS } from '@shared/constants/builder';
import { BUILDER_BLOCK_CATEGORIES, BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';
import { storeFeatureOn } from '@shared/utils/store-feature';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { builderPresetText, useBuilderLabels } from '@app/composables/use-builder-labels';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderLibraryStore } from '@app/stores/builder-library';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderFormDesigns, builderFormFromDesign } from '@app/utils/builder-form-designs';
import {
  BUILDER_ELEMENT_GROUP_NAMES,
  builderElementGroup,
  builderLibraryTerms,
  builderPresetNode,
  searchBuilderLibrary,
} from '@app/utils/builder-library';
import { builderBlockType, builderNodeRef, findBuilderNode } from '@app/utils/builder-outline';
import { builderLibraryOffers, builderNodeLevels, insertNode } from '@app/utils/builder-working-copy';
import type { BuilderLibraryOffer } from '@app/utils/builder-working-copy';
import { MESSAGES } from './library.i18n';
import { BuilderSchematic } from './schematic';

/** How many of the blocks used last are listed on top. */
const RECENT = 4;

/** What a row adds: a block as it comes, a ready kind of it (`presetNames` of the labels: an email of a form's line of text), or a ready form. */
interface LibraryPick {
  /** What the library remembers it by. */
  key: string;
  said: ReturnType<ReturnType<typeof useBuilderLabels>['blockOffer']>;
  preset?: string;
  design?: string;
}

/** The palette's row of an offer. */
interface LibraryRow extends CommandPaletteItem {
  key: string;
  type: string;
  label: string;
  description: string | undefined;
  /** Why the block cannot be added. */
  refusal: string | undefined;
  'aria-disabled'?: boolean;
  onSelect: (event: Event) => void;
}

@Component({
  selector: 'app-builder-library',
  imports: [BuilderSchematic, UiCommandPalette, UiEmpty, UiIcon, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './library.html',
})
export class BuilderLibrary {
  protected readonly cx = cx;
  protected readonly Infinity = Infinity;

  protected readonly i18n = useStoreI18n('components/Builder/Library', MESSAGES);
  protected readonly builderLabels = useBuilderLabels();
  private readonly library = useBuilderLibraryStore();
  private readonly store = useBuilderEditorStore();
  private readonly tenantStore = useTenantStore();
  private readonly builderEditorView = useBuilderEditorView();

  // On a phone the library takes the whole screen: a centred dialog taller than the screen clips its own title.
  protected readonly device = useDevice();

  protected readonly open = writableComputed({
    get: () => this.library.target() !== null,
    set: (value) => {
      if (!value) this.library.close();
    },
  });

  /** The node the new block goes into, when the library adds a block rather than a section. */
  private readonly parent = computed(() => {
    const target = this.library.target();
    const document = target && this.store.opened()[target.documentKey];
    return target?.parentId !== undefined && document
      ? findBuilderNode(document.copy.draft, target.parentId)
      : undefined;
  });

  protected readonly parentType = computed(() => this.parent() && builderBlockType(this.parent()!));

  /**
   * The same list as before while it offers the same: a save that is answered
   * hands the editor a new document, and the palette marks its first row again at
   * every new list, under whoever is on another with the arrow keys.
   */
  private readonly offers = linkedSignal<BuilderLibraryOffer[], BuilderLibraryOffer[]>({
    source: () => this.offersNow(),
    computation: (now, last) => {
      const before = last?.value;
      return before?.length === now.length &&
        now.every(
          ({ definition, refusal, room }, at) =>
            definition === before[at]!.definition && refusal === before[at]!.refusal && room === before[at]!.room,
        )
        ? before
        : now;
    },
  });

  protected readonly query = signal('');
  protected readonly searchField = computed(() => ({ icon: 'i-lucide-search', 'aria-label': this.i18n.t('search') }));

  private readonly picksOf = ({ definition: { type, presets }, room }: BuilderLibraryOffer): LibraryPick[] => [
    { key: type, said: this.builderLabels.blockOffer(type) },
    ...(presets ?? []).flatMap(({ id }) => {
      const said = this.builderLabels.presetOffer(type, id);
      return said ? [{ key: `${type}-${id}`, said, preset: id }] : [];
    }),
    // A ready form goes deeper than the empty one: only where all of it fits.
    ...(type === 'form'
      ? [...builderFormDesigns]
          .filter(([, { node }]) => builderNodeLevels(node) <= room)
          .map(([design]) => ({ key: `${type}-${design}`, said: this.builderLabels.formDesignOffer(design), design }))
      : []),
  ];

  private readonly rowOf = (offer: BuilderLibraryOffer, pick: LibraryPick): LibraryRow => ({
    key: pick.key,
    type: offer.definition.type,
    label: pick.said.label,
    description: pick.said.description,
    refusal: this.refusalText(offer),
    // Said, and not the palette's `disabled`: the arrow keys skip a disabled row, and its reason with it.
    ...(offer.refusal && { 'aria-disabled': true }),
    onSelect: (event: Event) => {
      // The palette marks what is picked as chosen; here a row adds, or does nothing.
      event.preventDefault();
      void this.add(offer, pick);
    },
  });

  /** Everything offered here, by name, with the group it is listed under. */
  private readonly entries = computed(() =>
    this.offers()
      .flatMap((offer) =>
        this.picksOf(offer).map((pick) => ({
          row: this.rowOf(offer, pick),
          texts: pick.said.texts,
          group: offer.definition.editor.category ?? builderElementGroup(offer.definition.type),
        })),
      )
      .toSorted((a, b) => a.row.label.localeCompare(b.row.label)),
  );

  /** The same with what each is found by, worked out at the first letter typed. */
  private readonly searchable = computed(() =>
    this.entries().map(({ row, texts }) => ({ row, ...builderLibraryTerms(texts()) })),
  );

  protected readonly found = computed(() =>
    searchBuilderLibrary(this.searchable(), this.query()).map(({ row }) => row),
  );

  /** The groups that offer something, in the library's order; what belongs to one element only has no heading. */
  private readonly listed = computed(() =>
    [
      { id: 'parts', label: undefined, of: undefined },
      ...BUILDER_BLOCK_CATEGORIES.map((name) => ({
        id: name,
        label: this.builderLabels.categoryLabel(name),
        of: name,
      })),
      ...BUILDER_ELEMENT_GROUP_NAMES.map((name) => ({
        id: name,
        label: this.builderLabels.elementGroupLabel(name),
        of: name,
      })),
    ]
      .map(({ id, label, of }) => ({
        id: `group-${id}`,
        label,
        items: this.entries()
          .filter(({ group }) => group === of)
          .map(({ row }) => row),
      }))
      .filter(({ items }) => items.length > 0),
  );

  /** One list, the best first, while something is searched for; else the groups, under what was used last, each row once. */
  protected readonly groups = computed<{ id: string; label?: string; items: LibraryRow[] }[]>(() => {
    if (this.query().trim() !== '') return [{ id: 'found', items: this.found() }];
    const [only, ...others] = this.listed();
    if (!only || others.length === 0) return only ? [{ ...only, label: undefined }] : [];
    const rows = this.entries().map(({ row }) => row);
    const recent = this.library
      .used()
      .flatMap((key) => rows.filter((row) => row.key === key))
      .slice(0, RECENT);
    return [
      { id: 'recent', label: this.i18n.t('recent'), items: recent },
      ...this.listed().map((group) => ({ ...group, items: group.items.filter((row) => !recent.includes(row)) })),
    ].filter(({ items }) => items.length > 0);
  });

  constructor() {
    watch(
      () => this.library.target(),
      () => {
        this.query.set('');
      },
    );
  }

  private offersNow(): BuilderLibraryOffer[] {
    const target = this.library.target();
    const document = target && this.store.opened()[target.documentKey];
    if (!target || !document) return [];
    return builderLibraryOffers(
      document.copy,
      target.documentKey,
      { parentId: target.parentId },
      builderEditorBlocks,
      (feature) => storeFeatureOn(this.tenantStore.config(), feature),
    );
  }

  private refusalText(offer: BuilderLibraryOffer): string | undefined {
    switch (offer.refusal) {
      case 'feature':
        return this.i18n.t('refusal.feature', { feature: this.builderLabels.featureLabel(offer.definition.feature!) });
      case 'perTemplate':
        return this.i18n.t('refusal.perTemplate', { count: offer.definition.limits.maxPerTemplate });
      case 'full':
        return this.i18n.t('refusal.full', {
          count: this.parentType() ? builderEditorBlocks.get(this.parentType()!)?.limits.maxBlocks : 0,
        });
      case 'most':
        return this.builderLabels.mostText(offer.definition.type);
      case 'lists':
        return this.i18n.t('refusal.lists', { count: DATA_LIMITS.maxQueriesPerDocument });
      default:
        return undefined;
    }
  }

  private async add(
    offer: BuilderLibraryOffer,
    { key, preset = BUILDER_DEFAULT_PRESET, design }: LibraryPick,
  ): Promise<void> {
    const target = this.library.target();
    const document = target && this.store.opened()[target.documentKey];
    if (!target || !document || offer.refusal || !this.store.canEdit()) return;
    const newId = () => crypto.randomUUID();
    const form =
      design &&
      builderFormFromDesign(builderFormDesigns.get(design)!, {
        blocks: builderEditorBlocks,
        locales: this.tenantStore.availableLocales(),
        newId,
      });
    const id = form ? form.id : newId();
    const node = form
      ? form.node
      : builderPresetNode(offer.definition, preset, builderEditorBlocks, builderPresetText, id, newId);
    const copy = insertNode(document.copy, target, id, node);
    for (const [locale, texts] of Object.entries(form ? form.i18n : {}))
      copy.i18n[locale] = { ...copy.i18n[locale], ...texts };
    this.store.change(target.documentKey, copy);
    this.library.remember(key);
    this.library.close();
    await this.builderEditorView.select(builderNodeRef(target.documentKey, id));
  }
}
