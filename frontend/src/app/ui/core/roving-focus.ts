import { Directive, ElementRef, inject, input, output } from '@angular/core';
import { focusIntent, focusTarget } from './arrow-navigation';
import type { Orientation } from './arrow-navigation';
import { useLocale } from './locale';

/** Marks an element as one of a set the arrow keys go through. */
const ITEM = '[data-reka-collection-item]';

/**
 * Makes a set of controls one stop of the Tab key: the arrow keys, Home and End move the focus inside it. Tab comes back to
 * the control that had it last, which its component knows by `itemFocus` and gives `tabindex="0"`, the others `-1`.
 * The controls carry `data-reka-collection-item`, and `data-disabled` when they are passed over.
 */
@Directive({
  selector: '[uiRovingFocus]',
  exportAs: 'uiRovingFocus',
  host: {
    'style': 'outline: none',
    '[attr.dir]': 'dir()',
    '[attr.data-orientation]': 'orientation()',
    '[attr.tabindex]': 'tabStop()',
    '(mousedown)': 'onMouseDown($event)',
    '(mouseup)': 'onMouseUp()',
    '(focus)': 'onGroupFocus()',
    '(focusout)': 'onFocusOut()',
    '(focusin)': 'onItemFocus($event)',
    '(keydown)': 'onKeyDown($event)',
  },
})
export class UiRovingFocus {
  private readonly group = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly dir = useLocale().dir;

  /** Which arrow keys move the focus: those along a row, or along a column. */
  readonly orientation = input.required<Orientation>({ alias: 'uiRovingFocus' });
  /** Whether it starts over past the end. */
  readonly rovingLoop = input<boolean | undefined>(true);
  /** Whether the arrow keys move the focus with Shift held too. */
  readonly rovingWithShift = input(false);
  /** Nothing in it can take the focus. */
  readonly rovingEmpty = input(false);
  readonly itemFocus = output<HTMLElement>();

  /** A press on the group focuses it too, and must not move the focus on. */
  private pressed = false;

  /** The controls that can take the focus, in the order of the page. */
  items(): HTMLElement[] {
    return [...this.group.querySelectorAll<HTMLElement>(ITEM)].filter(({ dataset }) => dataset['disabled'] === undefined);
  }

  protected tabStop(): number {
    return this.rovingEmpty() ? -1 : 0;
  }

  protected onMouseDown(event: MouseEvent): void {
    this.pressed = true;
    const item = (event.target as Element).closest<HTMLElement>(ITEM);
    if (!item) return;
    if (item.dataset['disabled'] === undefined) this.itemFocus.emit(item);
    else event.preventDefault();
  }

  protected onMouseUp(): void {
    setTimeout(() => { this.pressed = false; }, 1);
  }

  /** The group hands the focus to the chosen control, else to the one that had it last, else to the first. */
  protected onGroupFocus(): void {
    if (!this.pressed) {
      const items = this.items();
      (items.find(({ dataset }) => dataset['active'] === '') ?? items.find(({ tabIndex }) => tabIndex === 0) ?? items[0])?.focus();
    }
    this.pressed = false;
  }

  protected onFocusOut(): void {
    this.group.tabIndex = this.tabStop();
  }

  protected onItemFocus({ target }: FocusEvent): void {
    if ((target as Element).matches(ITEM)) this.itemFocus.emit(target as HTMLElement);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (event.defaultPrevented || target === this.group) return;
    // Shift+Tab must pass the group itself. The browser moves the focus right after this event, before a signal would be drawn.
    if (event.key === 'Tab' && event.shiftKey) this.group.tabIndex = -1;
    if (!target.matches(ITEM) || event.metaKey || event.ctrlKey || event.altKey || (event.shiftKey && !this.rovingWithShift())) return;
    const intent = focusIntent(event.key, this.orientation(), this.dir());
    if (!intent) return;
    event.preventDefault();
    focusTarget(this.items(), target, intent, this.rovingLoop() ?? false)?.focus();
  }
}
