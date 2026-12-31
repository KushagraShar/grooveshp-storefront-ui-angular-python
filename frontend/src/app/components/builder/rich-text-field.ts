import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiEditorToolbar } from '@ui/editor-toolbar/editor-toolbar';
import type { EditorToolbarItem } from '@ui/editor-toolbar/editor-toolbar';
import { UiEditor } from '@ui/editor/editor';
import type { EditorProps } from '@ui/editor/editor';
import type { EditorHandlers as EditorCustomHandlers } from '@ui/editor/handlers';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiPopover } from '@ui/popover/popover';
import { BUILDER_RICH_TEXT_HEADING_LEVELS } from '@shared/constants/builder-editor';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { builderRichTextLinkAllowed } from '@app/utils/builder-rich-text';
import { MESSAGES } from './rich-text-field.i18n';

type TiptapEditor = Parameters<EditorCustomHandlers[string]['canExecute']>[0];

/** A bordered field like the form's inputs, spaced for a narrow pane, scrolling past a screenful of text. */
const EDITOR_UI = {
  root: 'rounded-md ring ring-accented ring-inset',
  content: 'max-h-96 overflow-y-auto',
  base: 'px-3 py-2 *:my-3 sm:px-3',
};

@Component({
  selector: 'app-builder-rich-text-field',
  imports: [UiButton, UiEditor, UiEditorToolbar, UiFormField, UiInput, UiPopover, UiSlot],
  host: { 'data-host': '' },
  styleUrl: './rich-text-field.css',
  templateUrl: './rich-text-field.html',
})
export class BuilderRichTextField {
  /** The HTML the setting holds. */
  readonly value = input.required<string>();

  /** The setting's name, for the editing area's accessible name. */
  readonly label = input.required<string>();

  readonly disabled = input.required<boolean>();

  /** The new HTML, or `undefined` when nothing is left in it. */
  readonly update = output<string | undefined>();

  protected readonly EDITOR_UI = EDITOR_UI;

  private readonly editorRef = viewChild<UiEditor>('editorRefRef');

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Builder/RichTextField', MESSAGES);
    /**
     * What the editor may write: only markup the store's sanitiser keeps
     * (`src/core/utils/sanitize.py` in Django, which refuses a save that would lose
     * content), so a merchant never types something a save refuses or a page
     * drops. Headings start at the second level, under the section's own title;
     * no code blocks and no images (pictures come with the media library).
     */
    const STARTER_KIT: EditorProps['starterKit'] = {
      heading: { levels: [...BUILDER_RICH_TEXT_HEADING_LEVELS] },
      codeBlock: false,
      code: false,
      // No line added below a last table, so a stored table stays as it is (TipTap's
      // gap cursor writes below it); a list, quote or heading still gets one.
      trailingNode: { notAfter: ['table'] },
      link: { openOnClick: false, autolink: true, HTMLAttributes: { target: null, rel: null } },
    };
    // Django's sanitiser keeps `colspan` and `rowspan` on `td`/`th`, and `scope`
    // on `th`, and strips `colwidth`. Column resizing is off because it writes
    // inline widths, and `renderHTML` omits TipTap's default `<colgroup>` and
    // `min-width` style so stored HTML stays clean.
    const NO_COLWIDTH = { default: null, parseHTML: () => null, renderHTML: () => ({}) };
    const BuilderTable = Table.extend({
      renderHTML({ HTMLAttributes }) {
        return ['table', HTMLAttributes, ['tbody', 0]];
      },
      addKeyboardShortcuts() {
        return {
          ...this.parent?.(),
          // Move cell by cell with Tab, and from the last cell let focus leave the
          // field instead of appending rows forever (WCAG 2.1.2).
          Tab: () => this.editor.commands.goToNextCell(),
          Escape: () => {
            if (!this.editor.isActive('table')) return false;
            const root = this.editor.view.dom.closest('[data-slot="root"]');
            const target = root?.querySelector<HTMLElement>('[role="toolbar"] button:not(:disabled)');
            if (target) target.focus();
            else this.editor.commands.blur();
            return true;
          },
        };
      },
    }).configure({
      resizable: false,
    });
    const BuilderTableCell = TableCell.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          colwidth: NO_COLWIDTH,
        };
      },
    });
    const BuilderTableHeader = TableHeader.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          colwidth: NO_COLWIDTH,
          scope: {
            default: null,
            parseHTML: (element) => element.getAttribute('scope'),
            renderHTML: (attributes) => (attributes.scope ? { scope: attributes.scope } : {}),
          },
        };
      },
    });
    const EXTENSIONS = [BuilderTable, TableRow, BuilderTableHeader, BuilderTableCell];
    function hasHeaderRow(editor: TiptapEditor): boolean {
      const { $from } = editor.state.selection;
      for (let depth = $from.depth; depth > 0; depth--) {
        const node = $from.node(depth);
        if (node.type.name === 'table') {
          // Every cell, as TipTap's toggle reads it: a header column alone is no header row.
          return node.firstChild?.children.every((cell) => cell.type.name === 'tableHeader') ?? false;
        }
      }
      return false;
    }
    const TABLE_HANDLERS = {
      insertTable: {
        canExecute: (editor: TiptapEditor) =>
          !editor.isActive('table') && editor.can().insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
        execute: (editor: TiptapEditor) =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
        isActive: () => false,
      },
      addRowBefore: {
        canExecute: (editor: TiptapEditor) => editor.can().addRowBefore(),
        execute: (editor: TiptapEditor) => editor.chain().focus().addRowBefore(),
        isActive: () => false,
      },
      addRowAfter: {
        canExecute: (editor: TiptapEditor) => editor.can().addRowAfter(),
        execute: (editor: TiptapEditor) => editor.chain().focus().addRowAfter(),
        isActive: () => false,
      },
      deleteRow: {
        canExecute: (editor: TiptapEditor) => editor.can().deleteRow(),
        execute: (editor: TiptapEditor) => editor.chain().focus().deleteRow(),
        isActive: () => false,
      },
      addColumnBefore: {
        canExecute: (editor: TiptapEditor) => editor.can().addColumnBefore(),
        execute: (editor: TiptapEditor) => editor.chain().focus().addColumnBefore(),
        isActive: () => false,
      },
      addColumnAfter: {
        canExecute: (editor: TiptapEditor) => editor.can().addColumnAfter(),
        execute: (editor: TiptapEditor) => editor.chain().focus().addColumnAfter(),
        isActive: () => false,
      },
      deleteColumn: {
        canExecute: (editor: TiptapEditor) => editor.can().deleteColumn(),
        execute: (editor: TiptapEditor) => editor.chain().focus().deleteColumn(),
        isActive: () => false,
      },
      deleteTable: {
        canExecute: (editor: TiptapEditor) => editor.can().deleteTable(),
        execute: (editor: TiptapEditor) => editor.chain().focus().deleteTable(),
        isActive: () => false,
      },
    } satisfies EditorCustomHandlers;
    /**
     * The stored HTML as the editor reads it. The store keeps a table's
     * `<caption>`, which the editor's table has no place for and would read as a
     * first row of cells: it becomes a line above its table.
     */
    function withCaptionsAbove(stored: string): string {
      if (!stored.includes('<caption')) return stored;
      const { body } = new DOMParser().parseFromString(stored, 'text/html');
      for (const caption of body.querySelectorAll('table > caption')) {
        const line = body.ownerDocument.createElement('div');
        line.append(...caption.childNodes);
        caption.parentElement!.before(line);
        caption.remove();
      }
      return body.innerHTML;
    }
    const html = computed(() => withCaptionsAbove(this.value()));
    const isFieldEmpty = (): boolean => {
      const editor = this.editorRef()?.editor;
      if (!editor?.isEmpty) return false;
      let hasTable = false;
      editor.state.doc.descendants((node) => {
        if (node.type.name === 'table') {
          hasTable = true;
          return false;
        }
      });
      return !hasTable;
    };
    /**
     * An emptied editor still writes an empty paragraph; whether anything is
     * left is the editor's own document's answer (TipTap's `isEmpty`: no text
     * and no divider, plus any table even while its cells are still blank), so
     * an emptied field takes the setting out.
     */
    const update = (next: unknown): void => {
      const value = typeof next === 'string' ? next : '';
      this.update.emit(isFieldEmpty() ? undefined : value);
    };
    const items = computed<EditorToolbarItem<typeof TABLE_HANDLERS>[][]>(() => {
      const editor = this.editorRef()?.editor;
      return [
        [
          { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', 'aria-label': t('bold'), tooltip: { text: t('bold') } },
          {
            kind: 'mark',
            mark: 'italic',
            icon: 'i-lucide-italic',
            'aria-label': t('italic'),
            tooltip: { text: t('italic') },
          },
          {
            kind: 'mark',
            mark: 'underline',
            icon: 'i-lucide-underline',
            'aria-label': t('underline'),
            tooltip: { text: t('underline') },
          },
          {
            kind: 'mark',
            mark: 'strike',
            icon: 'i-lucide-strikethrough',
            'aria-label': t('strike'),
            tooltip: { text: t('strike') },
          },
        ],
        [
          {
            icon: 'i-lucide-heading',
            'aria-label': t('heading'),
            tooltip: { text: t('heading') },
            content: { align: 'start' },
            items: [
              { kind: 'paragraph', icon: 'i-lucide-pilcrow', label: t('paragraph') },
              ...BUILDER_RICH_TEXT_HEADING_LEVELS.map((level) => ({
                kind: 'heading' as const,
                level,
                icon: `i-lucide-heading-${level}`,
                label: t('headingLevel', { level }),
              })),
            ],
          },
          {
            kind: 'bulletList',
            icon: 'i-lucide-list',
            'aria-label': t('bulletList'),
            tooltip: { text: t('bulletList') },
          },
          {
            kind: 'orderedList',
            icon: 'i-lucide-list-ordered',
            'aria-label': t('orderedList'),
            tooltip: { text: t('orderedList') },
          },
          {
            kind: 'blockquote',
            icon: 'i-lucide-text-quote',
            'aria-label': t('blockquote'),
            tooltip: { text: t('blockquote') },
          },
          {
            kind: 'horizontalRule',
            icon: 'i-lucide-separator-horizontal',
            'aria-label': t('horizontalRule'),
            tooltip: { text: t('horizontalRule') },
          },
          {
            icon: 'i-lucide-table',
            'aria-label': t('table'),
            tooltip: { text: t('table') },
            content: { align: 'start' },
            items: [
              [{ kind: 'insertTable', icon: 'i-lucide-table', label: t('tableInsert') }],
              [
                { kind: 'addRowBefore', icon: 'i-lucide-rows-2-plus-top', label: t('tableAddRowBefore') },
                { kind: 'addRowAfter', icon: 'i-lucide-rows-2-plus-bottom', label: t('tableAddRowAfter') },
                { kind: 'deleteRow', icon: 'i-lucide-rows-2', label: t('tableDeleteRow') },
              ],
              [
                { kind: 'addColumnBefore', icon: 'i-lucide-columns-2-plus-left', label: t('tableAddColumnBefore') },
                { kind: 'addColumnAfter', icon: 'i-lucide-columns-2-plus-right', label: t('tableAddColumnAfter') },
                { kind: 'deleteColumn', icon: 'i-lucide-columns-2', label: t('tableDeleteColumn') },
              ],
              [
                {
                  type: 'checkbox',
                  icon: 'i-lucide-table-2',
                  label: t('tableHeaderRow'),
                  checked: editor ? hasHeaderRow(editor) : false,
                  disabled: !editor?.can().toggleHeaderRow(),
                  onUpdateChecked: () => {
                    editor?.chain().focus().toggleHeaderRow().run();
                  },
                },
                { kind: 'deleteTable', icon: 'i-lucide-trash', color: 'error', label: t('tableDelete') },
              ],
            ],
          },
        ],
        [{ slot: 'link' as const }],
      ];
    });
    // The link of the selection: an address the staff member types, applied to
    // the selected words (or the link the cursor is in), or taken off them.
    const linkOpen = signal(false);
    const linkHref = signal('');
    const linkError = signal(false);
    const openLink = (open: boolean): void => {
      linkOpen.set(open);
      if (!open) return;
      const href: unknown = this.editorRef()?.editor?.getAttributes('link').href;
      linkHref.set(typeof href === 'string' ? href : '');
      linkError.set(false);
    };
    const applyLink = (): void => {
      const href = linkHref().trim();
      if (href === '') {
        removeLink();
        return;
      }
      if (!builderRichTextLinkAllowed(href)) {
        linkError.set(true);
        return;
      }
      this.editorRef()?.editor?.chain().focus().extendMarkRange('link').setLink({ href }).run();
      linkOpen.set(false);
    };
    const removeLink = (): void => {
      this.editorRef()?.editor?.chain().focus().extendMarkRange('link').unsetLink().run();
      linkOpen.set(false);
    };
    return {
      t,
      STARTER_KIT,
      EXTENSIONS,
      TABLE_HANDLERS,
      html,
      update,
      items,
      linkOpen,
      linkHref,
      linkError,
      openLink,
      applyLink,
      removeLink,
    };
  });
}
