import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { UiButton } from '../../app/ui/button/button';
import { UiSlot } from '../../app/ui/core/slot';
import { UiEditorToolbar } from '../../app/ui/editor-toolbar/editor-toolbar';
import type { EditorToolbarItem } from '../../app/ui/editor-toolbar/editor-toolbar';
import { UiEditor } from '../../app/ui/editor/editor';
import type { EditorProps } from '../../app/ui/editor/editor';
import type { EditorHandlers } from '../../app/ui/editor/handlers';
import { showGallery } from './harness';

const HANDLERS = {
  insertTable: {
    canExecute: editor => editor.can().insertTable({ rows: 2, cols: 2, withHeaderRow: true }),
    execute: editor => editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }),
    isActive: () => false,
  },
} satisfies EditorHandlers;

/** The rich text field of the page builder, and one that holds Markdown. */
@Component({
  selector: 'gallery-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiEditor, UiEditorToolbar, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="w-[480px] space-y-6 p-6">
      <ui-editor
        #field [(modelValue)]="html" contentType="html" [starterKit]="starterKit" [extensions]="extensions" [handlers]="handlers" [image]="false"
        [mention]="false" [placeholder]="{ placeholder: 'Write here…', mode: 'firstLine' }" [editorProps]="{ attributes: { 'aria-label': 'Text', role: 'textbox' } }"
        [ui]="{ root: 'rounded-md ring ring-accented ring-inset', content: 'max-h-96 overflow-y-auto', base: 'px-3 py-2 *:my-3 sm:px-3' }" rootClass="w-full"
      >
        <ng-template uiSlot="default" let-editor="editor">
          <ui-editor-toolbar [editor]="editor" [items]="items" rootClass="flex-wrap border-b border-default p-1">
            <ng-template uiSlot="link">
              <ui-button icon="i-lucide-link" color="neutral" [variant]="editor.isActive('link') ? 'soft' : 'ghost'" size="sm" [rootAttrs]="{ 'aria-label': 'Link' }" />
            </ng-template>
          </ui-editor-toolbar>
        </ng-template>
      </ui-editor>
      <pre id="html" class="whitespace-pre-wrap">{{ html() }}</pre>
      <button id="set" (click)="html.set('<p>From <a href=&quot;https://a.example&quot;>outside</a></p>')">Set</button>
      <button id="clear" (click)="html.set('')">Clear</button>
      <ui-editor [(modelValue)]="markdown" contentType="markdown" [rootAttrs]="{ id: 'md' }" />
      <pre id="markdown">{{ markdown() }}</pre>
    </main>
  `,
})
class EditorPage {
  protected readonly html = signal<string>('<h2>Oak</h2><p>A <strong>solid</strong> chair.</p><ul><li><p>one</p></li><li><p>two</p></li></ul><hr>');
  protected readonly markdown = signal<string>('Some **bold** text\n\n- a\n- b');
  protected readonly handlers = HANDLERS;
  protected readonly extensions = [Table, TableRow, TableHeader, TableCell];
  protected readonly starterKit: EditorProps['starterKit'] = { heading: { levels: [2, 3, 4] }, codeBlock: false, code: false, link: { openOnClick: false } };
  protected readonly items: EditorToolbarItem<typeof HANDLERS>[][] = [
    [
      { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', 'aria-label': 'Bold', tooltip: { text: 'Bold' } },
      { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', 'aria-label': 'Italic', tooltip: { text: 'Italic' } },
    ],
    [
      {
        'icon': 'i-lucide-heading',
        'aria-label': 'Style',
        'tooltip': { text: 'Style' },
        'content': { align: 'start' },
        'items': [
          { kind: 'paragraph', icon: 'i-lucide-pilcrow', label: 'Text' },
          { kind: 'heading', level: 2, icon: 'i-lucide-heading-2', label: 'Heading 2' },
          { kind: 'heading', level: 3, icon: 'i-lucide-heading-3', label: 'Heading 3' },
        ],
      },
      { kind: 'bulletList', icon: 'i-lucide-list', 'aria-label': 'Bullets', tooltip: { text: 'Bullets' } },
      { kind: 'orderedList', icon: 'i-lucide-list-ordered', 'aria-label': 'Numbers', tooltip: { text: 'Numbers' } },
      { kind: 'blockquote', icon: 'i-lucide-text-quote', 'aria-label': 'Quote', tooltip: { text: 'Quote' } },
      { kind: 'horizontalRule', icon: 'i-lucide-separator-horizontal', 'aria-label': 'Line', tooltip: { text: 'Line' } },
      { icon: 'i-lucide-table', 'aria-label': 'Table', tooltip: { text: 'Table' }, items: [[{ kind: 'insertTable', icon: 'i-lucide-table', label: 'Insert table' }]] },
      { kind: 'undo', icon: 'i-lucide-undo', 'aria-label': 'Undo', tooltip: { text: 'Undo' } },
    ],
    [{ slot: 'link' }],
  ];
}

showGallery(EditorPage);
