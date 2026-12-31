import type { ChainedCommands, Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';

/** What a command is told besides its name. */
export interface CommandOptions {
  mark?: string;
  level?: number;
}

/** What a toolbar item asks for: its `kind` names the handler, the rest is the handler's to read. */
export interface EditorCommand<Own extends EditorHandlers = EditorHandlers> extends CommandOptions {
  kind?: keyof typeof EDITOR_HANDLERS | (keyof Own & string);
}

/** How the toolbar runs a kind of command, and whether it can and is already in force where the cursor is. */
export interface EditorHandler {
  canExecute: (editor: Editor, options: CommandOptions) => boolean;
  execute: (editor: Editor, options: CommandOptions) => ChainedCommands;
  isActive: (editor: Editor, options: CommandOptions) => boolean;
  isDisabled?: (editor: Editor, options: CommandOptions) => boolean;
}

export type EditorHandlers = Readonly<Record<string, EditorHandler>>;

type HeadingLevel = Parameters<ChainedCommands['toggleHeading']>[0]['level'];
type ListName = 'bulletList' | 'orderedList';
const LISTS: readonly ListName[] = ['bulletList', 'orderedList'];

const hasExtension = (editor: Editor, name: string) => editor.extensionManager.extensions.some(extension => extension.name === name);

const isInCode = (editor: Editor) => editor.isActive('code');

const markHandler: EditorHandler = {
  canExecute: (editor, { mark }) => editor.can().toggleMark(mark!),
  execute: (editor, { mark }) => editor.chain().focus().toggleMark(mark!),
  isActive: (editor, { mark }) => editor.isActive(mark!),
  isDisabled: (editor, { mark }) => !(mark! in editor.schema.marks),
};

const headingHandler: EditorHandler = {
  canExecute: (editor, { level }) => editor.can().toggleHeading({ level: level as HeadingLevel }),
  execute: (editor, { level }) => editor.chain().focus().toggleHeading({ level: level as HeadingLevel }),
  isActive: (editor, { level }) => editor.isActive('heading', { level }),
  isDisabled: isInCode,
};

/** A kind of block, by the command that puts it at the cursor. */
function blockHandler(name: string, command: 'toggleBlockquote' | 'toggleCodeBlock' | 'setHorizontalRule' | 'setParagraph'): EditorHandler {
  return {
    canExecute: editor => editor.can()[command](),
    execute: editor => editor.chain().focus()[command](),
    isActive: editor => editor.isActive(name),
    isDisabled: isInCode,
  };
}

function historyHandler(command: 'undo' | 'redo'): EditorHandler {
  return {
    canExecute: editor => editor.can()[command](),
    execute: editor => editor.chain()[command](),
    isActive: () => false,
  };
}

/** The text of a selected list, without the list itself. */
function insideOf(node: Node, { from, to }: NodeSelection): { from: number; to: number } {
  const first = node.firstChild?.firstChild;
  const last = node.lastChild?.lastChild;
  return { from: from + (first ? first.nodeSize : 1), to: to - (last ? last.nodeSize : 1) };
}

function listHandler(list: ListName): EditorHandler {
  const toggle = list === 'bulletList' ? 'toggleBulletList' : 'toggleOrderedList';
  const inList = (editor: Editor) => LISTS.some(name => hasExtension(editor, name) && editor.isActive(name));
  const leaveLists = (editor: Editor, chain: ChainedCommands) =>
    LISTS.filter(name => hasExtension(editor, name)).reduce((left, name) => left.lift(name), chain.liftListItem('listItem'));

  return {
    canExecute: editor => editor.can()[toggle]() || editor.isActive('listItem') || inList(editor),
    execute: (editor) => {
      const { selection } = editor.state;
      let chain = editor.chain().focus();
      if (selection instanceof NodeSelection) chain = chain.setTextSelection(insideOf(selection.node, selection)).clearNodes();
      if (editor.isActive(list)) return leaveLists(editor, chain).selectTextblockEnd();
      // From one kind of list to the other: out of the first before into the second.
      if (inList(editor)) chain = leaveLists(editor, chain);
      return chain[toggle]().selectTextblockEnd();
    },
    isActive: editor => editor.isActive(list),
    isDisabled: editor => !hasExtension(editor, list) || isInCode(editor),
  };
}

/** The commands every editor's toolbar knows. */
export const EDITOR_HANDLERS = {
  mark: markHandler,
  heading: headingHandler,
  paragraph: blockHandler('paragraph', 'setParagraph'),
  bulletList: listHandler('bulletList'),
  orderedList: listHandler('orderedList'),
  blockquote: blockHandler('blockquote', 'toggleBlockquote'),
  codeBlock: blockHandler('codeBlock', 'toggleCodeBlock'),
  horizontalRule: blockHandler('horizontalRule', 'setHorizontalRule'),
  undo: historyHandler('undo'),
  redo: historyHandler('redo'),
} satisfies EditorHandlers;
