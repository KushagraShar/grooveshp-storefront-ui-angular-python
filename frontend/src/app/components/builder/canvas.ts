import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useDebounceFn, useElementSize, useEventListener } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { deepSignal, watch } from '@core/reactivity';
import { useAnnouncer } from '@core/routing/route-announcer';
import { trustedUrl } from '@core/trusted-html';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { UiEmpty } from '@ui/empty/empty';
import { UiFieldGroup } from '@ui/field-group/field-group';
import { UiIcon } from '@ui/icon/icon';
import { UiSelect } from '@ui/select/select';
import { useToast } from '@ui/toast/use-toast';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { builderListCount } from '@shared/builder/data';
import { DATA_LIMITS } from '@shared/constants/builder';
import {
  BUILDER_CANVAS_CHANNEL,
  BUILDER_CANVAS_PREVIEW_DELAY_MS,
  BUILDER_CANVAS_QUERY,
  BUILDER_CANVAS_TOOLBAR,
  BUILDER_PREVIEW_DEVICES,
  BUILDER_PRIVATE_STATE_QUERY,
  BUILDER_THEME_DOCUMENT,
} from '@shared/constants/builder-editor';
import { localizedPath } from '@shared/i18n/locale-from-path';
import { ZodBuilderCanvasEvent } from '@shared/schemas/builder-canvas';
import type { BuilderCanvasBox, BuilderCanvasCommand, BuilderCanvasDocuments } from '@shared/schemas/builder-canvas';
import { zThemeSettings } from '@shared/theme/settings';
import type { SettingsPointer } from '@shared/types/builder';
import type { BuilderPreviewDevice, BuilderPreviewResponse, BuilderWorkingCopy } from '@shared/types/builder-editor';
import {
  builderDocumentAnswersSearch,
  builderDocumentAt,
  builderDocumentOutlet,
  builderDocumentPath,
  builderDocumentPrivate,
  builderDocumentRecord,
  builderRecordAt,
  parseBuilderDocumentKey,
} from '@shared/utils/builder-editor';
import { privatePageIsOneOfMany, privatePageStates } from '@shared/utils/private-preview';
import type { PrivatePageState } from '@shared/utils/private-preview';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { builderPreviewWord, useBuilderPreviewRecord } from '@app/composables/use-builder-preview-record';
import { useBuilderTextEditing } from '@app/composables/use-builder-text-editing';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import type { BuilderSaveState } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderLibraryStore } from '@app/stores/builder-library';
import { $api } from '@app/utils/api';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import {
  builderDocumentOfNode,
  builderDocumentProblem,
  builderNodeRef,
  parseBuilderNodeRef,
} from '@app/utils/builder-outline';
import { builderToolbarTop } from '@app/utils/builder-toolbar-top';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './canvas.i18n';
import { BuilderNodeActions } from './node-actions';

const DEVICE_ICONS = {
  phone: 'i-lucide-smartphone',
  tablet: 'i-lucide-tablet',
  desktop: 'i-lucide-monitor',
  full: 'i-lucide-maximize-2',
} as const satisfies Record<BuilderPreviewDevice, string>;

@Component({
  selector: 'app-builder-canvas',
  imports: [BuilderNodeActions, UiAlert, UiBadge, UiButton, UiEmpty, UiFieldGroup, UiIcon, UiSelect, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './canvas.html',
})
export class BuilderCanvas {
  /** The page document the preview draws. */
  readonly documentKey = input.required<string>();

  /**
   * What is looked at in place of a document: a stored version of the page, of
   * one of its section groups or of the theme the page is drawn with; or a page
   * nobody has made yet, which stands in for another and is called `name`.
   * The canvas is then a picture only, nothing in it selects, adds or moves
   * anything.
   */
  readonly preview = input<{ key: string; copy: BuilderWorkingCopy; name?: string }>();

  /** Undo or redo was pressed inside the page shown. */
  readonly step = output<'undo' | 'redo'>();

  protected readonly trustedUrl = trustedUrl;
  protected readonly styleText = styleText;
  protected readonly DEVICE_ICONS = DEVICE_ICONS;

  private readonly paneRef = viewChild<ElementRef<HTMLElement>>('paneRef');
  private readonly pane = computed(() => this.paneRef()?.nativeElement);
  private readonly frameRef = viewChild<ElementRef<HTMLIFrameElement>>('frameRef');
  private readonly frame = computed(() => this.frameRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Builder/Canvas', MESSAGES);
    const { documentLabel, nodeLabel, problemText } = useBuilderLabels();
    const store = useBuilderEditorStore();
    const autosave = useBuilderAutosaveStore();
    const assistant = useBuilderAssistantStore();
    const { device, selected, pickedAgain, locale, openDocument, select, setDevice } = useBuilderEditorView();
    const localePath = useLocalePath();
    const toast = useToast();
    const { width: paneWidth, height: paneHeight } = useElementSize(this.pane);
    /** Where the canvas stands: drawing the copies it was sent, showing them, or showing the last it could. */
    const state = signal<'loading' | 'drawn' | 'failed'>('loading');
    /** Whether what it shows is without the data of some section: an empty place there is a read that failed, not the store's own choice. */
    const readFailed = signal(false);
    /**
     * A template the page of every record draws (every blog post) has no page of
     * its own: it is drawn on the store's newest record (`useBuilderPreviewRecord`),
     * where a visitor sees it, or on the one a link of the preview led to.
     */
    const recordKind = computed(() => builderDocumentRecord(this.documentKey()));
    /** The search page has results to show only for a search: it searches for a word of the newest product. */
    const searches = computed(() => builderDocumentAnswersSearch(this.documentKey()));
    const {
      record: newestRecord,
      status: recordStatus,
      refresh: refreshRecord,
    } = useBuilderPreviewRecord(() => (searches() ? 'product' : recordKind()), locale);
    /** That product is still being found: the page waits, to be loaded once. */
    const findingWord = computed(() => searches() && (recordStatus() === 'pending' || recordStatus() === 'idle'));
    const followedRecord = signal<string | undefined>(undefined);
    watch(recordKind, () => {
      followedRecord.set(undefined);
    });
    /**
     * A private page (the cart, the checkout, the account, the sign-in) is drawn
     * on sample data, by a frame that holds nobody's session (`PRIVATE_PAGES`): the
     * editor asks for the preview itself and sends the answer.
     */
    const isPrivate = computed(() => builderDocumentPrivate(this.documentKey()));
    /** The states that page can be looked at in (a cart with products, an empty one), and the one it is in: the first, on every page opened. */
    const pageStates = computed(() =>
      isPrivate() ? privatePageStates(parseBuilderDocumentKey(this.documentKey()).name ?? '') : [],
    );
    const pageState = signal<PrivatePageState>('full');
    /** The template draws other pages too, and only this one is shown. */
    const oneOfMany = computed(() => {
      const { name = '' } = parseBuilderDocumentKey(this.documentKey());
      return isPrivate() && privatePageIsOneOfMany(name) ? name : undefined;
    });
    const pageStateItems = computed(() => pageStates().map((value) => ({ value, label: t(`states.${value}`) })));
    watch(
      () => this.documentKey(),
      () => {
        pageState.set('full');
      },
    );
    /**
     * The store page that draws the document, asked for as the preview
     * (`BUILDER_CANVAS_QUERY`), in the language being edited: the page then
     * asks for the preview in it (`X-Language`), and draws its own texts in it.
     */
    const src = computed(() => {
      const path = recordKind()
        ? (followedRecord() ?? newestRecord()?.path)
        : (builderDocumentPath(this.documentKey()) ?? builderDocumentOutlet(this.documentKey()));
      if (!path || findingWord()) return undefined;
      // As it is written: `localePath` knows the page by its name, and would open a
      // private page at its own address, with the person's own data.
      if (isPrivate()) {
        const asked =
          pageState() === 'full' ? '' : `${new URLSearchParams({ [BUILDER_PRIVATE_STATE_QUERY]: pageState() })}&`;
        return `${localizedPath(locale(), path)}?${asked}${BUILDER_CANVAS_QUERY}`;
      }
      const search =
        searches() && newestRecord()?.name
          ? `${new URLSearchParams({ query: builderPreviewWord(newestRecord()!.name) })}&`
          : '';
      return `${localePath(pathLocation(path), locale())}?${search}${BUILDER_CANVAS_QUERY}`;
    });
    /**
     * Why there is no preview: the template's record is still being found, could
     * not be read (`failed`), or the store has none to draw it on (`empty`); or
     * the document draws on no page.
     */
    const missing = computed<'finding' | 'failed' | 'empty' | 'none'>(() => {
      if (findingWord()) return 'finding';
      if (!recordKind()) return 'none';
      if (recordStatus() === 'error') return 'failed';
      return recordStatus() === 'success' ? 'empty' : 'finding';
    });
    /** Where the texts of that state are: the record's own words, one set per kind. */
    const missingTexts = computed(() => (recordKind() ? `records.${recordKind()!}.${missing()}` : 'none'));
    watch(src, () => {
      state.set('loading');
      forgetFrame();
    });
    /**
     * What the assistant's result would make of the document it was asked about,
     * while the person looks at it (`useBuilderAssistantStore().preview`): drawn
     * in place of the editor's copy, which is untouched. Never over a stored
     * version looked at.
     */
    const proposed = computed(() => (this.preview() ? undefined : assistant.preview()));
    /** The copies the preview draws: this page, and the section groups around it. */
    const documents = computed<BuilderCanvasDocuments>(() =>
      Object.fromEntries(
        [this.documentKey(), ...store.groups().map(({ key }) => key)].flatMap((key) => {
          const copy =
            this.preview()?.key === key
              ? this.preview()!.copy
              : proposed()?.documentKey === key
                ? proposed()!.copy
                : store.opened()[key]?.copy;
          return copy ? [[key, copy]] : [];
        }),
      ),
    );
    /** The selected node, when this canvas draws the document it is in: the page's own, and the section groups around it. */
    const selectedNode = computed(() => {
      const ref = selected() && !this.preview() ? parseBuilderNodeRef(selected()!) : undefined;
      return ref && ref.documentKey in documents() ? ref.nodeId : null;
    });
    /** Where the section under the pointer and the selected one are drawn in the canvas (its CSS pixels). */
    const boxes = signal<{
      hover: BuilderCanvasBox | null;
      selected: BuilderCanvasBox | null;
      changed: BuilderCanvasBox[];
      closes: BuilderCanvasBox[];
      pressed: BuilderCanvasBox | null;
    }>({ hover: null, selected: null, changed: [], closes: [], pressed: null });
    /** The node a click on the canvas picked, until the canvas is told that it is selected. */
    let picked: string | undefined;
    const tellSelection = (): void => {
      const node = selectedNode();
      const answersPress = node !== null && node === picked;
      if (answersPress) picked = undefined;
      const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'select', node, answersPress };
      this.frame()?.contentWindow?.postMessage(command, window.location.origin);
    };
    watch([selectedNode, pickedAgain], tellSelection);
    /** A text of the page typed over where it stands: what is stored for it goes to the canvas, and what is typed comes back. */
    const { editing, full, begin, write, end, forgetFrame, openSetting } = useBuilderTextEditing(documents, {
      tell: (text) => {
        const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'text', text };
        this.frame()?.contentWindow?.postMessage(command, window.location.origin);
      },
      named: (name) => t('editing.name', { name }),
      refused: (max) =>
        toast.add({
          id: 'builder:canvas-text',
          title: t('editing.refused'),
          description: t('editing.full', { max }),
          icon: 'i-lucide-triangle-alert',
          color: 'warning',
        }),
    });
    /** Whether a text of the page may be typed over: never by who may only look, nor in a version or a proposal looked at. */
    const writable = computed(() => store.canEdit() && !this.preview() && !proposed());
    /** What is said while a text is typed over: how it ends, and that nothing more fits. */
    const editingNote = computed(() => {
      const now = editing();
      if (!now) return '';
      if (full()) return t('editing.full', { max: now.field.maxLength });
      return t(now.field.kind === 'textarea' ? 'editing.lines' : 'editing.line');
    });
    // Said too, and cleared after, or the same words would not be said the next time.
    const announcer = useAnnouncer();
    watch(editingNote, (note) => (note ? announcer.polite(note) : announcer.set('')));
    /** The sections of this page the assistant's result changes: the canvas says where they are, to be outlined. */
    const changedNodes = computed(() => (proposed()?.documentKey === this.documentKey() ? proposed()!.sections : []));
    const tellChanged = (): void => {
      const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'changed', nodes: changedNodes() };
      this.frame()?.contentWindow?.postMessage(command, window.location.origin);
    };
    watch(changedNodes, tellChanged);
    /** What that frame asked for and its samples do not answer: a part of the page may be missing, and this names it. */
    const refusedRequests = deepSignal<string[]>([]);
    watch(src, () => {
      refusedRequests.set([]);
    });
    let latestPreview = 0;
    const sendPreview = async (): Promise<void> => {
      const request = ++latestPreview;
      try {
        const preview = await $api<BuilderPreviewResponse>('/api/builder/preview', {
          method: 'POST',
          // The language being edited, not the editor's own.
          headers: { 'X-Language': locale() },
          body: { documents: documents() },
        });
        if (request !== latestPreview) return;
        const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'preview', preview };
        this.frame()?.contentWindow?.postMessage(command, window.location.origin);
      } catch {
        // The route logs its own failure; the canvas keeps what it last drew.
        if (request === latestPreview) state.set('failed');
      }
    };
    const sendPreviewSoon = useDebounceFn(sendPreview, BUILDER_CANVAS_PREVIEW_DELAY_MS);
    const send = (): void => {
      const target = this.frame()?.contentWindow;
      if (!target) return;
      if (isPrivate()) {
        void sendPreviewSoon();
        return;
      }
      // A plain copy: the store's reactive copies cannot cross windows.
      const command: BuilderCanvasCommand = {
        channel: BUILDER_CANVAS_CHANNEL,
        type: 'documents',
        documents: JSON.parse(JSON.stringify(documents())),
      };
      target.postMessage(command, window.location.origin);
    };
    watch(documents, send, { deep: true });
    /** Asks for what is looked at again, drawn or not. */
    function retryPreview(): void {
      state.set('loading');
      send();
    }
    /** The theme being edited (or the version of it looked at), when the store has one: the canvas draws the page with it. */
    const theme = computed(() => {
      const copy = this.preview()?.key === BUILDER_THEME_DOCUMENT ? this.preview()!.copy : store.theme()?.copy;
      const parsed = zThemeSettings.safeParse(copy?.draft.settings);
      return parsed.success ? parsed.data : undefined;
    });
    /**
     * As it is sent, and compared: a save or a publish gives the theme a new object
     * with the same settings, which is no other theme, and one sent anew ends a
     * text being typed over.
     */
    const themeText = computed(() => theme() && JSON.stringify(theme()!));
    const sendTheme = (): void => {
      const target = this.frame()?.contentWindow;
      if (!target || !themeText()) return;
      const command: BuilderCanvasCommand = {
        channel: BUILDER_CANVAS_CHANNEL,
        type: 'theme',
        settings: JSON.parse(themeText()!),
      };
      target.postMessage(command, window.location.origin);
    };
    watch(themeText, sendTheme);
    /** A text was typed over, or was to be: the canvas is told what there is now, for the page itself to draw it. */
    function endEditing(node: string, pointer: SettingsPointer, how: 'end' | 'cancel'): void {
      end(node, pointer, how);
      // An answer on its way has the text of a pause.
      latestPreview++;
      send();
    }
    useEventListener(window, 'message', (event: MessageEvent) => {
      if (!this.frame() || event.source !== this.frame()!.contentWindow || event.origin !== window.location.origin)
        return;
      const message = ZodBuilderCanvasEvent.safeParse(event.data);
      if (!message.success) return;
      switch (message.data.type) {
        case 'ready':
          forgetFrame();
          send();
          sendTheme();
          tellSelection();
          tellChanged();
          break;
        case 'pick':
          if (!this.preview()) pick(message.data.node);
          break;
        case 'boxes':
          // The pointer left the frame for an insert point over it: the section it
          // was on stays the hovered one until the pointer leaves the insert point.
          boxes.set({
            hover: message.data.hover ?? (onInsertPoint() ? boxes().hover : null),
            selected: message.data.selected,
            changed: message.data.changed,
            closes: message.data.closes,
            pressed: message.data.pressed,
          });
          break;
        case 'editing': {
          const { node, pointer, state } = message.data;
          if (state === 'end' || state === 'cancel') endEditing(node, pointer, state);
          else if (state === 'full' || state === 'room') full.set(state === 'full');
          else if (writable()) (state === 'begin' ? begin : openSetting)(node, pointer);
          break;
        }
        case 'edit':
          write(message.data.node, message.data.pointer, message.data.value);
          break;
        case 'history':
          if (!this.preview()) this.step.emit(message.data.step);
          break;
        case 'assistant':
          if (!this.preview() && store.canEdit()) assistant.show();
          break;
        case 'drawn':
          state.set('drawn');
          readFailed.set(message.data.readFailed);
          break;
        case 'failed':
          state.set('failed');
          break;
        case 'refused':
          if (!refusedRequests().includes(message.data.request)) refusedRequests().push(message.data.request);
          break;
        case 'navigate':
          void follow(message.data.path);
          break;
      }
    });
    /**
     * What a click in the preview picked: a node of the page, or of a section
     * group drawn around it (the header, the footer). The preview says the node
     * only, so the document is the one of those drawn that holds it.
     */
    function pick(node: string): void {
      const key = builderDocumentOfNode(documents(), node);
      if (!key) return;
      picked = node;
      void select(builderNodeRef(key, node));
    }
    /**
     * A link followed in the preview: to another record the open template draws
     * (from one post to the next), the template stays open and is shown on that
     * one; else it opens the page it leads to, when the store builds that page
     * here.
     */
    const follow = async (path: string): Promise<void> => {
      if (this.preview()) return;
      const record = recordKind() && builderRecordAt(path, recordKind()!);
      if (record) {
        followedRecord.set(record);
        return;
      }
      const key = builderDocumentAt(
        path,
        store.pages().map(({ key }) => key),
      );
      if (key) {
        if (key !== this.documentKey()) await openDocument(key);
        return;
      }
      toast.add({
        title: t('elsewhere.title'),
        description: t('elsewhere.description', { path }),
        icon: 'i-lucide-info',
        color: 'info',
      });
    };
    /**
     * Why the store refused the last save of a document drawn here, for what is
     * wrong with the document as a whole (its lists, its size): no section and
     * no page setting shows those, so the canvas says them, in the editor's own
     * words for a code it knows and in the store's otherwise. A section group's
     * reason is named by the group.
     */
    const refusals = computed(() =>
      Object.keys(documents()).flatMap((key) => {
        const document = store.opened()[key];
        if (autosave.stateOf(key) !== 'invalid' || !document) return [];
        return (autosave.saves()[key]?.problems ?? [])
          .filter((problem) => builderDocumentProblem(problem.path))
          .map((problem) => {
            const reason =
              problem.code === 'too_many_queries'
                ? t('refused.codes.too_many_queries', {
                    count: builderListCount(Object.values(document.copy.draft.sections), builderEditorBlocks),
                    max: DATA_LIMITS.maxQueriesPerDocument,
                  })
                : problemText(problem);
            return key === this.documentKey() ? reason : `${documentLabel(key)}: ${reason}`;
          });
      }),
    );
    /** Whether the changes are on their way to the store: a preview that failed then says they are still saved. */
    const saving = computed(() => (['saved', 'pending', 'saving'] as BuilderSaveState[]).includes(autosave.overall()));
    const devices = Object.keys(BUILDER_PREVIEW_DEVICES) as BuilderPreviewDevice[];
    /**
     * The frame is drawn at the device's width and scaled down to fit the pane
     * when the pane is narrower, so a desktop page keeps its desktop layout.
     */
    const frameWidth = computed(() => BUILDER_PREVIEW_DEVICES[device()] ?? paneWidth());
    const scale = computed(() => (frameWidth() > 0 && paneWidth() > 0 ? Math.min(1, paneWidth() / frameWidth()) : 1));
    const frameStyle = computed(() => ({
      width: `${frameWidth()}px`,
      height: `${paneHeight() / scale()}px`,
      transform: scale() < 1 ? `scale(${scale()})` : undefined,
    }));
    /**
     * A box of the canvas in the pane's pixels: through the frame's offset in the
     * pane and its scale. Read when the boxes change, which the canvas reports on
     * every scroll and resize.
     */
    const inPane = (box: BuilderCanvasBox | null) => {
      const frameElement = this.frame();
      const paneElement = this.pane();
      if (!box || !frameElement || !paneElement) return undefined;
      const origin = frameElement.getBoundingClientRect();
      const within = paneElement.getBoundingClientRect();
      return {
        left: origin.left - within.left + box.x * scale(),
        top: origin.top - within.top + box.y * scale(),
        width: box.width * scale(),
        height: box.height * scale(),
      };
    };
    const hoverOutline = computed(() => inPane(boxes().hover));
    const selectedOutline = computed(() => inPane(boxes().selected));
    const changedOutlines = computed(() =>
      boxes().changed.flatMap((box) => {
        const outline = inPane(box);
        return outline ? [{ node: box.node, ...outline }] : [];
      }),
    );
    const pixels = (value: number) => `${value}px`;
    /** The toolbar sits beside what is selected (`builderToolbarTop`), never past the pane's edges, nor over the button that closes a window or the place just pressed: the second press of a double click is for the page. */
    const toolbarStyle = computed(() => {
      const outline = selectedOutline();
      if (!outline) return undefined;
      const left = Math.min(
        Math.max(outline.left, BUILDER_CANVAS_TOOLBAR.gap),
        paneWidth() - BUILDER_CANVAS_TOOLBAR.width - BUILDER_CANVAS_TOOLBAR.gap,
      );
      const inItsWay = [...boxes().closes, boxes().pressed].flatMap((box) => {
        const place = inPane(box);
        return place && place.left < left + BUILDER_CANVAS_TOOLBAR.width && place.left + place.width > left
          ? [place]
          : [];
      });
      return {
        top: pixels(builderToolbarTop(outline, paneHeight(), inItsWay)),
        left: pixels(left),
        width: pixels(BUILDER_CANVAS_TOOLBAR.width),
      };
    });
    const library = useBuilderLibraryStore();
    /** Whether the pointer is on an insert point: the hovered section keeps its outline and points while it is. */
    const onInsertPoint = signal(false);
    function leaveInsertPoint(): void {
      onInsertPoint.set(false);
    }
    /**
     * Where the preview offers to add a section: below the section under the
     * pointer and below the selected one, and above the first section, so every
     * place between sections is one click away. Each is a point on the edge of
     * that section's outline, in the pane's pixels, and the index the new section
     * takes in the page.
     */
    const insertPoints = computed(() => {
      const document = store.opened()[this.documentKey()];
      if (!store.canEdit() || !document || this.preview() || editing()) return [];
      const order = document.copy.draft.order;
      const nameOf = (node: string) => {
        const section = document.copy.draft.sections[node];
        return section ? nodeLabel(section) : node;
      };
      const points = new Map<string, { key: string; left: number; top: number; index: number; label: string }>();
      for (const box of [boxes().hover, boxes().selected]) {
        const outline = inPane(box);
        const index = box ? order.indexOf(box.node) : -1;
        if (!box || !outline || index < 0) continue;
        const left = outline.left + outline.width / 2;
        points.set(`below:${box.node}`, {
          key: `below:${box.node}`,
          left,
          top: outline.top + outline.height,
          index: index + 1,
          label: t('insert.below', { name: nameOf(box.node) }),
        });
        if (index === 0)
          points.set(`above:${box.node}`, {
            key: `above:${box.node}`,
            left,
            top: outline.top,
            index: 0,
            label: t('insert.above', { name: nameOf(box.node) }),
          });
      }
      return [...points.values()];
    });
    const insertAt = (index: number): void => {
      onInsertPoint.set(false);
      library.open(this.documentKey(), { index });
    };
    const pageName = computed(() => this.preview()?.name ?? documentLabel(this.documentKey()));
    /**
     * Until the preview has drawn what is looked at, its frame holds the published
     * page, which is something else: it is not shown, and a failure says so
     * instead of leaving that page under this one's name.
     */
    const notDrawn = computed(() => this.preview() !== undefined && state() !== 'drawn');
    return {
      t,
      store,
      device,
      setDevice,
      state,
      readFailed,
      refreshRecord,
      isPrivate,
      pageState,
      oneOfMany,
      pageStateItems,
      src,
      missing,
      missingTexts,
      proposed,
      documents,
      editing,
      editingNote,
      refusedRequests,
      send,
      retryPreview,
      refusals,
      saving,
      devices,
      frameStyle,
      hoverOutline,
      selectedOutline,
      changedOutlines,
      pixels,
      toolbarStyle,
      onInsertPoint,
      leaveInsertPoint,
      insertPoints,
      insertAt,
      pageName,
      notDrawn,
    };
  });
}
