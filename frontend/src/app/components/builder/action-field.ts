import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { UiSelect } from '@ui/select/select';
import { actionAvailable, pageTakesAction } from '@shared/builder/actions';
import { openableWindows } from '@shared/builder/windows';
import { BUILDER_ACTION_TARGETS } from '@shared/constants/builder';
import { BUILDER_WINDOW_TYPES } from '@shared/constants/builder-windows';
import type { BuilderActionKind, BuilderLink, BuilderRecordRef } from '@shared/types/builder';
import { parseBuilderDocumentKey } from '@shared/utils/builder-editor';
import { storeFeatureOn } from '@shared/utils/store-feature';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { builderBlockType, parseBuilderNodeRef } from '@app/utils/builder-outline';
import { builderDocumentNodes, builderNodeShown, builderSubtreeIds } from '@app/utils/builder-working-copy';
import { MESSAGES } from './action-field.i18n';
import { BuilderLinkField } from './link-field';
import { BuilderOfferPicker } from './offer-picker';
import { BuilderRecordPicker } from './record-picker';

type Mode = 'link' | BuilderActionKind;

/**
 * What a button does: it follows a link, or it does something on the page to
 * a product or an offer the merchant picks, or opens one of the page's windows,
 * chosen by its title (`builderField.action`). One control
 * for both, because a button holds one of them: choosing a kind changes
 * nothing until its target is picked, so what is saved always works.
 */
@Component({
  selector: 'app-builder-action-field',
  imports: [BuilderLinkField, BuilderOfferPicker, BuilderRecordPicker, UiSelect],
  host: { 'data-host': '' },
  templateUrl: './action-field.html',
})
export class BuilderActionField {
  /** The setting's name, for the controls' accessible names. */
  readonly label = input.required<string>();

  /** The stored action. */
  readonly value = input.required<unknown>();

  /** The stored link. */
  readonly link = input.required<unknown>();

  /** What the link it may hold instead is called; none where it may hold no link. */
  readonly linkLabel = input<string>();

  readonly disabled = input.required<boolean>();

  /** The new action, or `undefined` for none. */
  readonly update = output<({ kind: BuilderActionKind } & Record<string, unknown>) | undefined>();

  readonly updateLink = output<BuilderLink | undefined>();

  protected readonly i18n = useStoreI18n('components/Builder/ActionField', MESSAGES);
  private readonly tenantStore = useTenantStore();
  private readonly store = useBuilderEditorStore();
  private readonly builderEditorView = useBuilderEditorView();
  private readonly builderLabels = useBuilderLabels();
  private readonly KINDS = Object.keys(BUILDER_ACTION_TARGETS) as BuilderActionKind[];

  private readonly stored = computed(() => {
    const value =
      typeof this.value() === 'object' && this.value() !== null ? (this.value() as Record<string, unknown>) : undefined;
    const kind = this.KINDS.find((known) => known === value?.kind);
    return kind ? { kind, id: value?.[BUILDER_ACTION_TARGETS[kind]] } : undefined;
  });

  private readonly storedKind = computed(() => this.stored()?.kind);
  /** The kind on screen. An undo, or another person's edit, moves the control with what is stored. */
  protected readonly mode = linkedSignal<Mode>(() => this.storedKind() ?? 'link');
  private readonly place = computed(() =>
    this.builderEditorView.selected() ? parseBuilderNodeRef(this.builderEditorView.selected()!) : undefined,
  );

  /** Whether a button of the page being edited may do it (the checkout keeps its cart still). */
  private readonly pageTakes = (kind: BuilderActionKind) =>
    pageTakesAction(this.place() && parseBuilderDocumentKey(this.place()!.documentKey).name, kind);

  protected readonly refused = computed(() => {
    const mode = this.mode();
    return mode !== 'link' && !this.pageTakes(mode);
  });

  /** What the store can do on this page, and what is stored though it cannot. */
  protected readonly modes = computed(() => [
    ...(this.linkLabel() !== undefined ? [{ label: this.i18n.t('mode.link'), value: 'link' as const }] : []),
    ...this.KINDS.filter(
      (kind) =>
        kind === this.stored()?.kind ||
        (this.pageTakes(kind) &&
          actionAvailable(kind, (feature) => storeFeatureOn(this.tenantStore.config(), feature))),
    ).map((kind) => ({ label: this.i18n.t(`mode.${kind}`), value: kind })),
  ]);

  /** The id the kind on screen holds: none while its target is still to be picked. */
  protected readonly target = computed(() => {
    const stored = this.stored();
    return stored?.kind === this.mode() && typeof stored.id === 'number' ? stored.id : undefined;
  });

  /** The windows of the page being edited that this button may open, each by its title: not the one it stands in, which is open already. Two of one title are told apart by their number. */
  protected readonly windows = computed(() => {
    const ref = this.place();
    const draft = ref && this.store.opened()[ref.documentKey]?.copy.draft;
    if (!draft) return [];
    const openable = openableWindows(draft);
    const found = builderDocumentNodes(draft).filter(
      ({ id, node }) =>
        (BUILDER_WINDOW_TYPES as readonly string[]).includes(builderBlockType(node)) &&
        !builderSubtreeIds(draft, id).includes(ref.nodeId),
    );
    const names = found.map(({ node }) => this.builderLabels.nodeLabel(node));
    return found.map(({ id }, index) => {
      const name = names[index]!;
      const same = names.slice(0, index).filter((other) => other === name).length;
      return {
        value: id,
        label: names.indexOf(name) === names.lastIndexOf(name) ? name : `${name} (${same + 1})`,
        hidden: !builderNodeShown(draft, id),
        empty: !openable.has(id),
      };
    });
  });

  private readonly windowId = computed(() =>
    this.stored()?.kind === 'openWindow' && this.mode() === 'openWindow'
      ? (this.stored()!.id as string | undefined)
      : undefined,
  );
  protected readonly opens = computed(() => this.windows().find(({ value }) => value === this.windowId()));

  /** What is wrong with the window it opens, or what is missing: on the page such a button is not drawn. */
  protected readonly windowNote = computed(() => {
    if (this.windows().length === 0)
      return this.i18n.t('noWindow', {
        window: this.builderLabels.blockLabel('modal'),
        panel: this.builderLabels.blockLabel('slideover'),
      });
    if (this.windowId() === undefined) return this.i18n.t('untilWindow');
    if (!this.opens()) return this.i18n.t('windowGone');
    if (this.opens()!.hidden) return this.i18n.t('windowHidden');
    return this.opens()!.empty ? this.i18n.t('windowEmpty') : undefined;
  });

  protected readonly setWindow = (id: unknown) => {
    if (typeof id === 'string') this.update.emit({ kind: 'openWindow', [BUILDER_ACTION_TARGETS.openWindow]: id });
  };

  protected setMode(next: unknown): void {
    const chosen = this.modes().find(({ value }) => value === next)?.value;
    if (!chosen || chosen === this.mode()) return;
    const held = this.stored();
    this.mode.set(chosen);
    // Two kinds on one kind of record: the record chosen stays.
    if (
      chosen !== 'link' &&
      held &&
      BUILDER_ACTION_TARGETS[chosen] === BUILDER_ACTION_TARGETS[held.kind] &&
      typeof held.id === 'number'
    )
      this.setTarget(held.id);
    else if (chosen === 'link' && held) this.update.emit(undefined);
  }

  protected setTarget(id: number): void {
    const mode = this.mode();
    if (mode !== 'link') this.update.emit({ kind: mode, [BUILDER_ACTION_TARGETS[mode]]: id });
  }

  protected setProduct(ref: BuilderRecordRef | undefined): void {
    if (ref?.kind === 'product') this.setTarget(ref.id);
  }
}
