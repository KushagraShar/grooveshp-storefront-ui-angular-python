import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { asReadonly, watch } from '@core/reactivity';
import type { BuilderCanvasDocuments, BuilderCanvasText } from '@shared/schemas/builder-canvas';
import type { SettingsPointer } from '@shared/types/builder';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderBlockType, builderDocumentOfNode, builderNodeRef, findBuilderNode } from '@app/utils/builder-outline';
import type { BuilderTextField } from '@app/utils/builder-settings-fields';
import { builderTextField, builderTextTaken, builderTextValue } from '@app/utils/builder-text';
import { writeNodeSetting } from '@app/utils/builder-translation';
import { builderNodePath } from '@app/utils/builder-working-copy';
import { useBuilderEditorView } from './use-builder-editor-view';
import { useBuilderLabels } from './use-builder-labels';
import { useBuilderPublishProblems } from './use-builder-publish-problems';

/** The text being typed over on the canvas, from its beginning to its end. */
interface BuilderTextEditing {
  documentKey: string;
  node: string;
  pointer: SettingsPointer;
  field: BuilderTextField;
  /** The language it is written in: the one edited when it began, whatever is edited when its last words arrive. */
  locale: string;
  /** Its step of the undo history, one from the first key to the last. */
  step: string;
}

let editings = 0;

/**
 * The editor's half of typing over a text on the canvas
 * (`app/builder/canvas/bridge.ts`). The canvas names a node and a setting and
 * sends what was typed; what may be typed over, what is stored there and what
 * is written is decided here, against the block's own schema
 * (`builderTextField`, `builderTextTaken`). Written as the settings form
 * writes it: the setting in the draft's language, its translation in another.
 *
 * `documents` are the copies the canvas draws; `tell` gives the canvas the
 * text to type over, or ends it, `named` is what the text is called there,
 * from the name of its setting, and `refused` says that what was typed last
 * was too long to keep.
 */
export function useBuilderTextEditing(
  documents: Signal<BuilderCanvasDocuments>,
  {
    tell,
    named,
    refused,
  }: {
    tell: (text: BuilderCanvasText | null) => void;
    named: (setting: string) => string;
    refused: (max: number) => void;
  },
) {
  const { settingLabel } = useBuilderLabels();
  const store = useBuilderEditorStore();
  const publish = useBuilderPublishProblems();
  const { locale, askSetting } = useBuilderEditorView();

  const editing = signal<BuilderTextEditing | undefined>(undefined);
  /** Nothing more fits in it. */
  const full = signal(false);

  /** What a text on the canvas is a setting of, when it may be typed over. */
  function textOf(node: string, pointer: SettingsPointer) {
    const documentKey = builderDocumentOfNode(documents(), node);
    const copy = documentKey === undefined ? undefined : store.opened()[documentKey]?.copy;
    const field = copy && builderTextField(copy, node, pointer, locale(), builderEditorBlocks);
    return documentKey !== undefined && copy && field ? { documentKey, copy, field } : undefined;
  }

  /** Whether that is the text being typed over. */
  const isOpen = (node: string, pointer: SettingsPointer) => editing()?.node === node && editing()!.pointer === pointer;

  /**
   * Gives the canvas what is stored, for it to be typed over; a text that is
   * none is left as it is. One asked for again before the canvas had it is
   * open already, and was given.
   */
  function begin(node: string, pointer: SettingsPointer): void {
    if (isOpen(node, pointer)) return;
    const text = textOf(node, pointer);
    if (!text) return;
    const { documentKey, copy, field } = text;
    const type = builderBlockType(findBuilderNode(copy.draft, node)!);
    full.set(false);
    editing.set({ documentKey, node, pointer, field, locale: locale(), step: `canvas/${++editings}` });
    tell({
      node,
      pointer,
      value: builderTextValue(copy, node, pointer, locale()),
      maxLength: field.maxLength ?? null,
      multiline: field.kind === 'textarea',
      name: named(settingLabel(type, field.path)),
    });
  }

  /** The field of the text being typed over, as its node takes it now. */
  const fieldNow = computed(() => {
    const now = editing();
    const copy = now && store.opened()[now.documentKey]?.copy;
    return copy && builderTextField(copy, now.node, now.pointer, now.locale, builderEditorBlocks);
  });

  /** Writes what was typed, when it is of the text being typed over and its node takes it as it is now. */
  function write(node: string, pointer: SettingsPointer, value: string): void {
    const now = editing();
    const copy = now && store.opened()[now.documentKey]?.copy;
    const field = fieldNow();
    if (!now || !copy || !field || !isOpen(node, pointer)) return;
    if (!builderTextTaken(field, value)) {
      if (field.maxLength !== undefined && value.length > field.maxLength) refused(field.maxLength);
      return;
    }
    store.change(now.documentKey, writeNodeSetting(copy, now.locale, node, now.field.path, value), {
      coalesce: now.step,
      whole: true,
    });
  }

  /** It is over, as `cancel` when nothing was meant to change: then nothing of it is left, in the history either. */
  function end(node: string, pointer: SettingsPointer, how: 'end' | 'cancel'): void {
    const now = editing();
    if (!now || !isOpen(node, pointer)) return;
    editing.set(undefined);
    if (how === 'cancel') {
      store.forget(now.step);
      return;
    }
    store.commit(now.step);
    // What stops a publish is said of the draft: a translation of it solves nothing.
    if (now.locale === DEFAULT_LOCALE) publish.changed(now.documentKey, now.node, now.field.path);
  }

  /** The canvas started anew: what was sent stays, as the step it is. */
  function forgetFrame(): void {
    if (editing()) store.commit(editing()!.step);
    editing.set(undefined);
  }

  /** Opens the setting in the panel, in a browser that cannot type over it on the page. */
  function openSetting(node: string, pointer: SettingsPointer): void {
    const text = textOf(node, pointer);
    if (text) void askSetting(builderNodeRef(text.documentKey, node), text.field.path);
  }

  /**
   * What the text was given on: where its node stands, by the nodes around it
   * (moved or removed, the page no longer draws it where it is typed), and how
   * long it may be (another layout may take less).
   */
  const place = computed(() => {
    const now = editing();
    const copy = now && store.opened()[now.documentKey]?.copy;
    return copy && JSON.stringify([builderNodePath(copy, now.node), fieldNow()?.maxLength]);
  });
  watch(place, (_now, before) => {
    if (editing() && before !== undefined) tell(null);
  });

  return { editing: asReadonly(editing), full, begin, write, end, forgetFrame, openSetting };
}
