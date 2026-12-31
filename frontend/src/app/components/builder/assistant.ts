import { Component, computed, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { nextRender, onMounted } from '@core/lifecycle';
import { watch, writableComputed } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { UiChatMessage } from '@ui/chat-message/chat-message';
import { UiChatPromptSubmit } from '@ui/chat-prompt-submit/chat-prompt-submit';
import { UiChatPrompt } from '@ui/chat-prompt/chat-prompt';
import { UiChatShimmer } from '@ui/chat-shimmer/chat-shimmer';
import { UiChatTool } from '@ui/chat-tool/chat-tool';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { UiKbd } from '@ui/kbd/kbd';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { BUILDER_DOCUMENT_NODE_ID } from '@shared/constants/builder';
import {
  BUILDER_ASSISTANT_ERROR_CODES,
  BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH,
} from '@shared/constants/builder-assistant';
import type { BuilderNode } from '@shared/types/builder';
import type { BuilderAssistantErrorCode, BuilderAssistantMode } from '@shared/types/builder-assistant';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useBuilderSelection } from '@app/composables/use-builder-selection';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import type { BuilderAssistantScope } from '@app/stores/builder-assistant';
import { useBuilderBrandGuideStore } from '@app/stores/builder-brand-guide';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import {
  builderAssistantAsks,
  builderAssistantDisplay,
  builderAssistantNeeds,
  builderAssistantPageAsks,
  builderAssistantRenewalDate,
  builderAssistantSliceDisplay,
} from '@app/utils/builder-assistant';
import type { BuilderAssistantChange } from '@app/utils/builder-assistant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderBlockType, findBuilderNode } from '@app/utils/builder-outline';
import { builderStaticPart } from '@app/utils/builder-working-copy';
import { retryWhen } from '@app/utils/chat';
import { MESSAGES } from './assistant.i18n';
import { BuilderPlanReview } from './plan-review';
import { BuilderReferenceField } from './reference-field';

const TOOLS: Record<string, { icon: string; key: string }> = {
  get_page: { icon: 'i-lucide-file-search', key: 'read' },
  list_blocks: { icon: 'i-lucide-layout-grid', key: 'catalogue' },
  get_block: { icon: 'i-lucide-layout-grid', key: 'catalogue' },
  find_link_targets: { icon: 'i-lucide-link', key: 'links' },
  find_media: { icon: 'i-lucide-images', key: 'media' },
  add_section: { icon: 'i-lucide-plus', key: 'add' },
  update_section: { icon: 'i-lucide-pencil-line', key: 'update' },
  move_section: { icon: 'i-lucide-arrow-down-up', key: 'move' },
  remove_section: { icon: 'i-lucide-trash-2', key: 'remove' },
  set_texts: { icon: 'i-lucide-languages', key: 'texts' },
  propose_page_plan: { icon: 'i-lucide-images', key: 'design' },
  offer_ideas: { icon: 'i-lucide-lightbulb', key: 'ideas' },
};

interface ReviewLine {
  /** The language the text is in; none for a setting that is the same in every language. */
  locale?: string;
  text: string;
}

interface ReviewRow {
  id: string;
  title: string;
  /** What the setting held before, in the store's default language; shown struck out. */
  before?: string;
  /** What it holds after, in every language the assistant wrote it in. */
  lines: ReviewLine[];
  /** The name of the addition this change waits for, while that one is not kept. */
  needs?: string;
}

/** Refusals that asking the same again cannot change. */
const FINAL_CODES: readonly string[] = [
  'session_expired',
  'cannot_edit',
  'assistant_unavailable',
  'budget_exhausted',
  'bad_request',
  'turn_too_large',
  'reference_rejected',
  'reference_unreadable',
] satisfies BuilderAssistantErrorCode[];

@Component({
  selector: 'app-builder-assistant',
  imports: [
    BuilderPlanReview,
    BuilderReferenceField,
    UiAlert,
    UiAvatar,
    UiBadge,
    UiButton,
    UiChatMessage,
    UiChatPrompt,
    UiChatPromptSubmit,
    UiChatShimmer,
    UiChatTool,
    UiEmpty,
    UiKbd,
    UiRadioGroup,
    UiSlot,
    UiTooltip,
  ],
  host: { 'data-host': '' },
  templateUrl: './assistant.html',
})
export class BuilderAssistant {
  protected readonly String = String;
  protected readonly Number = Number;
  protected readonly Boolean = Boolean;
  protected readonly BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH = BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH;

  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly root = computed(() => this.rootRef()?.nativeElement);
  private readonly planReview = viewChild<BuilderPlanReview>('planReviewRef');

  /**
   * The editor's AI assistant, in the settings pane beside the settings (and
   * in the same drawer on a narrow screen): what it can be asked about the
   * selection, the conversation, and the changes it proposes field by field,
   * each kept or undone by the person. The page shows what keeping would make
   * (`components/builder/canvas.ts`); nothing is written until Keep.
   */
  protected readonly i18n = useStoreI18n('components/Builder/Assistant', MESSAGES);

  protected readonly assistant = useBuilderAssistantStore();
  protected readonly brandGuide = useBuilderBrandGuideStore();
  protected readonly editor = useBuilderEditorStore();
  private readonly tenantStore = useTenantStore();
  protected readonly builderSelection = useBuilderSelection();
  protected readonly builderEditorView = useBuilderEditorView();
  protected readonly builderLabels = useBuilderLabels();
  protected readonly input = signal('');
  protected readonly aboutPage = computed(() => this.assistant.wholePage() || !this.builderSelection.selection());

  /** What an ask is about: the selected node, or the open page (`nodeId: null`) when none is or the person chose the page. */
  private readonly scope = computed<BuilderAssistantScope>(() =>
    this.builderSelection.selection() && !this.aboutPage()
      ? {
          documentKey: this.builderSelection.selection()!.documentKey,
          nodeId: this.builderSelection.selection()!.nodeId,
        }
      : { documentKey: this.builderEditorView.documentKey(), nodeId: null },
  );

  protected readonly pageLabel = computed(() => this.builderLabels.documentLabel(this.builderEditorView.documentKey()));

  protected readonly scopeItems = computed(() => [
    { label: this.builderSelection.selection()?.label ?? '', value: 'section', icon: 'i-lucide-crosshair' },
    { label: this.i18n.t('scope.page'), value: 'page', icon: 'i-lucide-file-text' },
  ]);

  protected readonly scopeValue = writableComputed({
    get: () => (this.aboutPage() ? 'page' : 'section'),
    set: (value: string) => {
      this.assistant.wholePage.set(value === 'page');
    },
  });

  protected readonly asks = computed(() => {
    if (this.aboutPage()) return builderAssistantPageAsks(this.tenantStore.isMultilingual());
    const current = this.builderSelection.selection();
    const document = current && this.editor.opened()[current.documentKey];
    const node = current && document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined;
    const definition = node && builderEditorBlocks.get(builderBlockType(node));
    const part =
      current && document ? builderStaticPart(document.copy, current.nodeId, builderEditorBlocks) : undefined;
    return definition ? builderAssistantAsks(definition, this.tenantStore.schemaName(), part) : [];
  });

  protected readonly state = computed(() => this.assistant.state());
  protected readonly blocked = computed(() => this.assistant.blocked());
  protected readonly renewsOn = computed(() =>
    this.state() ? builderAssistantRenewalDate(this.state()!.budget.resetsAt, this.i18n.locale()) : '',
  );
  private readonly working = computed(() => this.assistant.status() === 'working');
  protected readonly status = computed(() =>
    this.working() ? 'streaming' : this.assistant.failure() ? 'error' : 'ready',
  );
  protected readonly reviewing = computed(() => !this.working() && this.assistant.changes().length > 0);
  protected readonly stale = computed(() => this.assistant.stale() && this.assistant.changes().length > 0);

  /**
   * Whether the document the changes are for is one the editor shows now: the
   * open page and the section groups and theme around it. Keep writes THAT
   * document, so it is offered only while the person looks at it.
   */
  protected readonly inView = computed(
    () =>
      !this.assistant.asked() ||
      this.editor.documentsWith(this.builderEditorView.documentKey()).includes(this.assistant.asked()!.documentKey),
  );

  protected readonly elsewhere = computed(() =>
    this.assistant.asked() && !this.inView()
      ? this.builderLabels.documentLabel(this.assistant.asked()!.documentKey)
      : undefined,
  );
  protected readonly ideas = computed(() => this.assistant.ideas());

  /** A design to plan the open page from, while the person puts it together. */
  protected readonly reference = this.assistant.given;

  protected readonly choosing = computed(() => this.assistant.giving() && this.assistant.readsDesigns());

  /** Whether the plan is for the page the editor shows: it is built only while the person looks at it. */
  protected readonly planInView = computed(
    () => this.assistant.review()?.documentKey === this.builderEditorView.documentKey(),
  );

  /** Whether a design can be given now: not while something waits for the person's answer. */
  protected readonly canGiveDesign = computed(
    () => this.assistant.readsDesigns() && !this.working() && !this.reviewing() && !this.assistant.review(),
  );

  /** An ask's own words are what the assistant receives, as the shopping chat's suggestions are. */
  protected readonly ask = (key: string, mode: BuilderAssistantMode) =>
    this.send(this.i18n.t(`asks.${key}.message`), mode);

  protected readonly toolMeta = (name: string) => TOOLS[name] ?? { icon: 'i-lucide-cog', key: 'generic' };

  /** The last assistant message is empty while the model thinks: until a step or a word arrives the panel says it is working. */
  protected readonly thinking = computed(() => {
    const last = this.assistant.messages().at(-1);
    return this.working() && last?.role === 'assistant' && last.text === '' && last.tools.length === 0;
  });

  protected readonly rows = computed<ReviewRow[]>(() =>
    this.assistant.changes().map((change) => {
      const needed = builderAssistantNeeds(change, this.assistant.changes());
      return { ...this.rowOf(change), ...(needed && { needs: this.nodeName(needed.nodeId) }) };
    }),
  );

  protected readonly ideaItems = computed(() =>
    (this.ideas() ?? []).map((idea, index) => ({
      value: String(index),
      label: idea.title,
      description: idea.summary,
    })),
  );

  private readonly isErrorCode = (code: string): code is BuilderAssistantErrorCode =>
    BUILDER_ASSISTANT_ERROR_CODES.some((known) => known === code);

  /** Why the last turn gave nothing, in the editor's words for a code it knows and in the gateway's for the rest. */
  protected readonly failureText = computed(() => {
    const failure = this.assistant.failure();
    if (!failure) return undefined;
    if (!this.isErrorCode(failure.code)) return failure.message ?? this.i18n.t('error.codes.turn_failed');
    if (failure.code === 'rate_limited') {
      return failure.retryAfter
        ? this.i18n.t('error.rateLimited', { when: retryWhen(failure.retryAfter, this.i18n.locale()) })
        : this.i18n.t('error.rateLimitedSoon');
    }
    // Who may choose the store's model is given the way to it (`failureActions`); anyone else, whom to ask.
    if (failure.code === 'reference_unreadable')
      return this.i18n.t(this.state()?.settingsUrl ? 'error.unreadable.manage' : 'error.unreadable.ask');
    // The gateway names the file and the limit; what to do about it is the editor's.
    if (failure.code === 'reference_rejected')
      return `${failure.message ?? ''} ${this.i18n.t('error.codes.reference_rejected')}`.trim();
    return this.i18n.t(`error.codes.${failure.code}`);
  });

  /** What the person can do about it from here. */
  protected readonly failureActions = computed<ButtonOptions[]>(() => {
    const code = this.assistant.failure()?.code ?? '';
    // The budget came back since: what it stopped can be asked again.
    const final = FINAL_CODES.includes(code) && !(code === 'budget_exhausted' && this.assistant.canAsk());
    const look = { color: 'error', variant: 'outline', size: 'xs' } as const;
    return [
      // A plan that did not get built is back under review, with its own button to build it.
      ...(final || this.assistant.review()
        ? []
        : [
            {
              ...look,
              label: this.i18n.t('error.retry'),
              icon: 'i-lucide-rotate-ccw',
              onClick: this.assistant.retryOnCurrent,
            },
          ]),
      ...(code === 'turn_too_large'
        ? [{ ...look, label: this.i18n.t('new'), icon: 'i-lucide-square-pen', onClick: this.assistant.reset }]
        : []),
      ...(code === 'reference_unreadable' && this.state()?.settingsUrl
        ? [
            {
              ...look,
              label: this.i18n.t('noProfile.action'),
              icon: 'i-lucide-external-link',
              to: this.state()!.settingsUrl!,
              target: '_blank' as const,
            },
          ]
        : []),
      ...(this.assistant.design() && this.canGiveDesign()
        ? [{ ...look, label: this.i18n.t('design.another'), icon: 'i-lucide-images', onClick: () => this.openDesign() }]
        : []),
    ];
  });

  constructor() {
    onMounted(() => {
      void this.brandGuide.ensureLoaded();
    });
    // The plan takes the prompt's place: whoever was in the panel goes on from its title
    // (`components/builder/editor.ts` tells anybody else).
    watch(
      () => this.assistant.review() !== undefined,
      async (arrived) => {
        if (!arrived || !this.root()?.contains(document.activeElement)) return;
        await nextRender();
        this.planReview()?.focus();
      },
    );
    // The shortcut and the buttons that open the assistant put the cursor in its prompt. The panel may
    // mount after them, and after the plan of a new page came.
    watch(
      () => this.assistant.focusRequests(),
      () => {
        void this.focusPrompt();
      },
    );
    onMounted(() => this.focusPrompt());
  }

  protected openBrandVoice(): void {
    this.assistant.open.set(false);
    void this.builderEditorView.openPanel('brand-voice');
  }

  protected send(text: string, mode: BuilderAssistantMode = 'change'): void {
    const message = text.trim();
    if (!message || this.blocked() || this.working()) return;
    this.input.set('');
    void this.assistant.ask(message, this.scope(), mode);
  }

  /** Puts the keyboard in the prompt, or on the plan that stands in its place. */
  private async focusPrompt(): Promise<void> {
    await nextRender();
    const prompt = this.root()?.querySelector('textarea');
    if (prompt) prompt.focus();
    else this.planReview()?.focus();
  }

  protected async openDesign(): Promise<void> {
    this.assistant.giving.set(true);
    await nextRender();
    this.root()?.querySelector<HTMLElement>('[data-design] [role="button"]')?.focus();
  }

  protected closeDesign(): void {
    this.assistant.dropGiven();
    void this.focusPrompt();
  }

  protected async sendDesign(): Promise<void> {
    const page = this.builderEditorView.documentKey();
    const prepared = await this.reference.prepare();
    // The files stay where another turn, a plan or proposed changes arrived meanwhile.
    if (!prepared || !this.canGiveDesign()) return;
    this.closeDesign();
    await this.assistant.readDesign(page, prepared, this.builderLabels.designAsk('read'));
  }

  protected buildPlan(): void {
    void this.assistant.buildPlan(this.builderLabels.designAsk('build'));
    void this.focusPrompt();
  }

  protected cancelPlan(): void {
    this.assistant.cancelPlan();
    void this.focusPrompt();
  }

  /** A node of the document the ask was about, from the copy it was sent as or the one the assistant answered. */
  private nodeOf(nodeId: string): BuilderNode | undefined {
    const turn = this.assistant.asked();
    return (
      turn &&
      (findBuilderNode(turn.base.draft, nodeId) ??
        (this.assistant.preview() ? findBuilderNode(this.assistant.preview()!.copy.draft, nodeId) : undefined))
    );
  }

  /** What it is called. */
  private nodeName(nodeId: string): string {
    const node = this.nodeOf(nodeId);
    return node ? this.builderLabels.nodeLabel(node) : nodeId;
  }

  /** Its block's type, whose own names its settings go by. */
  private nodeType(nodeId: string): string {
    const node = this.nodeOf(nodeId);
    return node ? builderBlockType(node) : '';
  }

  private rowOf(change: BuilderAssistantChange): ReviewRow {
    const own = change.kind === 'setting' ? change.nodeId === this.assistant.asked()?.nodeId : true;
    switch (change.kind) {
      case 'setting': {
        const label =
          change.nodeId === BUILDER_DOCUMENT_NODE_ID
            ? this.builderLabels.documentSettingLabel(change.name)
            : this.builderLabels.settingLabel(this.nodeType(change.nodeId), change.name);
        const after = builderAssistantDisplay(change.after);
        const lines: ReviewLine[] = [
          ...(after ? [{ locale: change.translatable ? DEFAULT_LOCALE : undefined, text: after }] : []),
          ...change.translations.flatMap(({ locale: language, after: slice }) => {
            const text = builderAssistantSliceDisplay(slice, change.name);
            return text ? [{ locale: language, text }] : [];
          }),
        ];
        return {
          id: change.id,
          title:
            own || change.nodeId === BUILDER_DOCUMENT_NODE_ID ? label : `${this.nodeName(change.nodeId)} · ${label}`,
          before: builderAssistantDisplay(change.before),
          lines:
            lines.length > 0
              ? lines
              : [{ locale: change.translatable ? DEFAULT_LOCALE : undefined, text: this.i18n.t('review.cleared') }],
        };
      }
      case 'visibility':
        return {
          id: change.id,
          title: this.i18n.t(change.hidden ? 'review.hidden' : 'review.shown', { name: this.nodeName(change.nodeId) }),
          lines: [],
        };
      case 'moved':
        return { id: change.id, title: this.i18n.t('review.moved', { name: this.nodeName(change.nodeId) }), lines: [] };
      case 'added':
        return { id: change.id, title: this.i18n.t('review.added', { name: this.nodeName(change.nodeId) }), lines: [] };
      case 'removed':
        return {
          id: change.id,
          title: this.i18n.t('review.removed', { name: this.nodeName(change.nodeId) }),
          lines: [],
        };
      case 'order':
        return {
          id: change.id,
          title: this.i18n.t('review.order', {
            name: change.parentId ? this.nodeName(change.parentId) : this.i18n.t('review.page'),
          }),
          before: change.before.map((nodeId) => this.nodeName(nodeId)).join(' → '),
          lines: [{ text: change.after.map((nodeId) => this.nodeName(nodeId)).join(' → ') }],
        };
    }
  }
}
