import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, InjectionToken, afterRenderEffect, computed, contentChildren, inject, input, model, signal, untracked,
  viewChild,
} from '@angular/core';
import type { Signal } from '@angular/core';
import { mergeAttributes } from '@tiptap/core';
import type { AnyExtension, Content, Editor, EditorOptions, JSONContent } from '@tiptap/core';
import Code from '@tiptap/extension-code';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Image from '@tiptap/extension-image';
import Mention from '@tiptap/extension-mention';
import Placeholder from '@tiptap/extension-placeholder';
import type { PlaceholderOptions } from '@tiptap/extension-placeholder';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import type { StarterKitOptions } from '@tiptap/starter-kit';
import { defu } from 'defu';
import { onDestroy, onMounted } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import type { RootAttrs } from '../core/attrs';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/editor';
import { EDITOR_HANDLERS } from './handlers';
import type { EditorHandlers } from './handlers';
import { ReactiveEditor } from './reactive-editor';

export type EditorContentType = 'html' | 'json' | 'markdown';

/** A hint where nothing is written yet: on the first line of an empty document, or on every empty line. */
export type EditorPlaceholder = Partial<PlaceholderOptions> & { mode?: 'firstLine' | 'everyLine' };

/** The inputs of an editor that say what can be written in it, for a caller that keeps them apart from its template. */
export interface EditorProps {
  contentType?: EditorContentType;
  starterKit?: Partial<StarterKitOptions>;
  placeholder?: string | EditorPlaceholder;
  extensions?: readonly AnyExtension[];
  handlers?: EditorHandlers;
  editorProps?: EditorOptions['editorProps'];
}

/** The commands of the editor a toolbar stands in, those the application adds included. */
export const EDITOR_COMMANDS = new InjectionToken<Signal<EditorHandlers>>('ui-editor commands');

const RULE = HorizontalRule.extend({
  renderHTML() {
    return ['div', mergeAttributes(this.options.HTMLAttributes, { 'data-type': this.name }), ['hr']];
  },
});

const mentionText = (attrs: Record<string, unknown>) => `${String(attrs['mentionSuggestionChar'] ?? '@')}${String(attrs['label'] ?? attrs['id'])}`;
const MENTION = Mention.configure({
  HTMLAttributes: { class: 'mention' },
  renderText: ({ node }) => mentionText(node.attrs),
  renderHTML: ({ options, node }) => ['span', mergeAttributes({ 'data-type': 'mention' }, options.HTMLAttributes), mentionText(node.attrs)],
});

/**
 * A rich text editor on TipTap. The default slot, drawn above the text, gets `editor` and is drawn again as its state changes.
 *
 * What the editor is made with (extensions, attributes, whether it can be edited) is read once, as it appears in the browser.
 */
@Component({
  selector: 'ui-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  providers: [{ provide: EDITOR_COMMANDS, useFactory: () => inject(UiEditor).commands }],
  template: `
    <ng-content select="[uiSlot]" />
    <div data-slot="root" [class]="styles().root({ class: [ui()?.['root'], rootClass()] })">
      @if (instance(); as editor) {
        <ng-container [ngTemplateOutlet]="slots()['default'] ?? null" [ngTemplateOutletContext]="{ editor, handlers: commands() }" />
        <div #content role="presentation" data-slot="content" [class]="styles().content({ class: ui()?.['content'] })"></div>
      }
    </div>
  `,
})
export class UiEditor {
  readonly modelValue = model<string | JSONContent>();
  /** What `modelValue` holds. Text is read as HTML unless said otherwise. */
  readonly contentType = input<EditorProps['contentType']>();
  readonly starterKit = input<EditorProps['starterKit']>();
  readonly placeholder = input<EditorProps['placeholder']>();
  readonly image = input(true, { transform: orDefault(true) });
  readonly mention = input(true, { transform: orDefault(true) });
  readonly extensions = input<EditorProps['extensions']>();
  /** Commands of the application's own for the toolbar, by kind. */
  readonly handlers = input<EditorProps['handlers']>();
  readonly editable = input(true, { transform: orDefault(true) });
  readonly editorProps = input<EditorProps['editorProps']>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** Attributes of the editing area. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');

  protected readonly instance = signal<ReactiveEditor | undefined>(undefined);
  readonly commands = computed((): EditorHandlers => ({ ...EDITOR_HANDLERS, ...this.handlers() }));

  protected readonly styles = componentTheme('editor', theme, () => {
    const placeholder = this.placeholder();
    return { placeholderMode: typeof placeholder === 'object' ? placeholder.mode : undefined };
  });

  /** The TipTap editor, once in the browser. A template or a computed that reads it follows its state too. */
  get editor(): Editor | undefined {
    return this.instance();
  }

  constructor() {
    onMounted(() => this.instance.set(this.create()));
    onDestroy(() => this.instance()?.destroy());
    afterRenderEffect(() => {
      const element = this.content()?.nativeElement;
      if (element) untracked(() => this.instance()!.mount(element));
    });
    watch(this.modelValue, value => this.show(value));
  }

  private create(): ReactiveEditor {
    const contentType = this.type();
    return new ReactiveEditor({
      element: null,
      content: this.modelValue() as Content,
      contentType,
      extensions: this.allExtensions(contentType),
      editable: this.editable(),
      editorProps: defu(this.editorProps(), {
        attributes: {
          autocomplete: 'off',
          autocorrect: 'off',
          autocapitalize: 'off',
          ...this.rootAttrs() as Record<string, string>,
          class: this.styles().base({ class: this.ui()?.['base'] }),
        },
      }),
      onCreate: ({ editor }) => {
        // The placeholder is drawn by a transaction, and a new editor has had none.
        if (this.placeholder()) editor.view.dispatch(editor.state.tr);
      },
      onUpdate: ({ editor, transaction, appendedTransactions }) => {
        if (transaction.docChanged || appendedTransactions.some(({ docChanged }) => docChanged)) this.modelValue.set(this.read(editor));
      },
    });
  }

  private type(): EditorContentType {
    return this.contentType() ?? (typeof this.modelValue() === 'string' ? 'html' : 'json');
  }

  private allExtensions(contentType: EditorContentType): AnyExtension[] {
    const given = this.placeholder();
    const { mode: _, ...placeholder } = typeof given === 'string' ? { placeholder: given } as EditorPlaceholder : given ?? {};
    return [
      ...(contentType === 'markdown' ? [Markdown.configure({ markedOptions: { gfm: true } })] : []),
      StarterKit.configure(defu(this.starterKit(), {
        // The editor's own versions of the two follow.
        code: false,
        horizontalRule: false,
        dropcursor: { color: 'var(--ui-primary)', width: 2 },
        link: { openOnClick: false },
      }) as Partial<StarterKitOptions>),
      Code.extend({ excludes: 'code' }),
      RULE,
      ...(this.image() ? [Image] : []),
      ...(this.mention() ? [MENTION] : []),
      ...(given ? [Placeholder.configure({ showOnlyWhenEditable: false, showOnlyCurrent: true, ...placeholder })] : []),
      ...this.extensions() ?? [],
    ];
  }

  private read(editor: Editor): string | JSONContent {
    switch (this.type()) {
      case 'html': return editor.getHTML();
      case 'markdown': return editor.getMarkdown();
      case 'json': return editor.getJSON();
    }
  }

  /** Puts a value set from outside in the editor, the cursor where it was if there is still text there. */
  private show(value: string | JSONContent | undefined): void {
    const editor = this.instance();
    if (!editor || value === undefined || value === null) return;
    const text = (content: string | JSONContent) => (typeof content === 'string' ? content : JSON.stringify(content));
    if (text(this.read(editor)) === text(value)) return;

    const cursor = editor.state.selection.from;
    editor.commands.setContent(value, { contentType: this.type() });
    if (cursor <= editor.state.doc.content.size) editor.commands.setTextSelection(cursor);
  }
}
