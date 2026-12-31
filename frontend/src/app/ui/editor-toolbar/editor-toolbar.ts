import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, inject, input } from '@angular/core';
import type { Editor } from '@tiptap/core';
import { UiButton } from '../button/button';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiDropdownMenu } from '../dropdown-menu/dropdown-menu';
import { EDITOR_COMMANDS } from '../editor/editor';
import type { EditorCommand, EditorHandlers } from '../editor/handlers';
import theme from '../theme/editor-toolbar';
import { UiTooltip } from '../tooltip/tooltip';

/**
 * A button of the toolbar, or with `items` a menu of commands, or with `slot` whatever the caller draws in its place.
 * `Own` are the commands the application adds to the editor's.
 */
export interface EditorToolbarItem<Own extends EditorHandlers = EditorHandlers> extends EditorCommand<Own> {
  slot?: string;
  icon?: string;
  label?: string;
  color?: string;
  'aria-label'?: string;
  tooltip?: { text?: string };
  items?: readonly EditorMenuItem<Own>[] | readonly (readonly EditorMenuItem<Own>[])[];
  /** Where the menu of `items` opens. */
  content?: { align?: 'start' | 'center' | 'end' };
}

/** A line of a toolbar menu: a command by its `kind`, or an item as the dropdown menu takes them. */
export interface EditorMenuItem<Own extends EditorHandlers = EditorHandlers> extends EditorCommand<Own> {
  type?: 'label' | 'separator' | 'link' | 'checkbox';
  icon?: string;
  label?: string;
  color?: string;
  checked?: boolean;
  disabled?: boolean;
  onUpdateChecked?: (checked: boolean) => void;
}

/** Kinds that are on or off where the cursor is, and say so. */
const TOGGLES = new Set(['mark', 'heading', 'blockquote', 'bulletList', 'orderedList', 'codeBlock']);

const isGrouped = <T>(items: readonly T[] | readonly (readonly T[])[]): items is readonly (readonly T[])[] => Array.isArray(items[0]);
const inGroups = <T>(items: readonly T[] | readonly (readonly T[])[] = []): readonly (readonly T[])[] => (isGrouped(items) ? items : [items]);

/** The buttons above an editor's text, in groups. It stands in the slot of a `ui-editor`, whose commands it runs. */
@Component({
  selector: 'ui-editor-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiButton, UiDropdownMenu, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './editor-toolbar.html',
})
export class UiEditorToolbar<Own extends EditorHandlers = EditorHandlers> {
  private readonly commands = inject(EDITOR_COMMANDS);

  readonly editor = input.required<Editor>();
  readonly items = input<readonly EditorToolbarItem<Own>[] | readonly (readonly EditorToolbarItem<Own>[])[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  protected readonly styles = componentTheme('editorToolbar', theme, () => ({ layout: 'fixed' }));

  protected readonly groups = computed(() => {
    const items = this.items();
    return items?.length ? inGroups(items).map(group => group.map(item => this.draw(item))) : [];
  });

  protected readonly isActive = (item: EditorCommand<Own>): boolean =>
    this.editor().isEditable && !!item.kind && (this.commands()[item.kind]?.isActive(this.editor(), item) ?? false);

  protected readonly isDisabled = (item: EditorCommand<Own> & { disabled?: boolean }): boolean => {
    const editor = this.editor();
    if (!editor.isEditable) return true;
    if (!item.kind) return item.disabled ?? false;
    const handler = this.commands()[item.kind];
    return !!handler && (!!handler.isDisabled?.(editor, item) || !handler.canExecute(editor, item));
  };

  protected readonly run = (item: EditorCommand<Own>): void => {
    if (item.kind && !this.isDisabled(item)) this.commands()[item.kind]?.execute(this.editor(), item).run();
  };

  /** An item with what the cursor's place makes of it. */
  private draw(item: EditorToolbarItem<Own>) {
    const menu = item.items && inGroups(item.items).map(group => group.map(line => this.menuItem(line)));
    if (!menu) {
      const active = this.isActive(item);
      return { item, active, disabled: this.isDisabled(item), icon: item.icon, label: item.label, pressed: item.kind && TOGGLES.has(item.kind) ? active : undefined };
    }
    // The menu's button shows which of its commands is in force.
    const lines = menu.flat();
    const current = lines.find(line => line.active);
    const actions = lines.filter(({ type }) => type !== 'separator' && type !== 'label');
    return {
      item,
      menu,
      active: !!current,
      disabled: actions.every(line => line.disabled),
      icon: current?.icon ?? item.icon,
      label: item.label === undefined ? undefined : current?.label ?? item.label,
      pressed: undefined,
    };
  }

  private menuItem(line: EditorMenuItem<Own>) {
    if (!line.kind) return { ...line, active: false, disabled: this.isDisabled(line) };
    return { ...line, active: this.isActive(line), disabled: this.isDisabled(line), onSelect: () => this.run(line) };
  }
}
