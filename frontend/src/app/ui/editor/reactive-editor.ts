import { signal } from '@angular/core';
import { Editor } from '@tiptap/core';
import type { EditorOptions } from '@tiptap/core';
import type { EditorState } from '@tiptap/pm/state';

/** TipTap's editor for templates: what reads its state (`isActive`, `can`, `getAttributes`...) is drawn again after each transaction. */
export class ReactiveEditor extends Editor {
  private readonly transactions = signal(0);

  constructor(options: Partial<EditorOptions>) {
    super(options);
    const changed = () => this.transactions.update(count => count + 1);
    this.on('mount', changed);
    this.on('transaction', changed);
  }

  override get state(): EditorState {
    // The base constructor reads the state before this class has its fields.
    this.transactions?.();
    return super.state;
  }
}
