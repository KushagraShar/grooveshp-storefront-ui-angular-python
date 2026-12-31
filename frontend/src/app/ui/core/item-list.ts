import { ApplicationRef, Directive, ElementRef, inject, input, signal } from '@angular/core';
import { focusIntent, focusTarget } from './arrow-navigation';
import type { FocusIntent } from './arrow-navigation';
import { Typeahead } from './overlay/typeahead';

export interface ItemListOptions {
  /** What the items are drawn in, while it is drawn. */
  container: () => HTMLElement | undefined;
  /** Whether the highlighted item has the focus. Under a search field it has not: the field keeps the focus. */
  movesFocus?: () => boolean;
  /** Whether the highlight stays on an item the pointer has left, as in a list that is searched. In a menu it goes. */
  keepsHighlight?: boolean;
}

const ITEM = '[data-reka-collection-item]:not([data-disabled])';
const ARROWS_AND_EDGES = ['ArrowUp', 'ArrowDown', 'Home', 'End'];
const hasModifier = ({ ctrlKey, altKey, metaKey }: KeyboardEvent) => ctrlKey || altKey || metaKey;
/** What an item is found by. Not all its text: the initials of an avatar may stand before its label. */
const textOf = (item: HTMLElement) => (item.querySelector('[data-slot="itemLabel"]') ?? item).textContent.trim();

/**
 * The items of a menu, a select or a palette, one of which is highlighted. The highlight follows the pointer, the arrow
 * keys and, where the items have the focus, what is typed. Each item is an element with {@link UiListItem}. Made in an
 * injection context.
 */
export class ItemList {
  private readonly current = signal<HTMLElement | undefined>(undefined);
  readonly highlighted = this.current.asReadonly();
  private readonly typeahead = new Typeahead();
  private readonly app = inject(ApplicationRef);

  constructor(private readonly options: ItemListOptions) {}

  get keepsHighlight(): boolean {
    return this.options.keepsHighlight ?? false;
  }

  /** The items that can be chosen, in the order of the page. */
  items(): HTMLElement[] {
    return [...this.options.container()?.querySelectorAll<HTMLElement>(ITEM) ?? []];
  }

  highlight(item: HTMLElement | undefined, { scroll = true } = {}): void {
    if (!item) return;
    this.current.set(item);
    if (this.movesFocus()) item.focus({ preventScroll: true });
    if (scroll) item.scrollIntoView({ block: 'nearest' });
  }

  /** Takes the highlight off. The focus stays in the list, for the next key. */
  clear(): void {
    if (this.current() && this.movesFocus()) this.options.container()?.focus({ preventScroll: true });
    this.current.set(undefined);
  }

  /** Forgets the highlight and what was typed, as the list closes. */
  reset(): void {
    this.current.set(undefined);
    this.typeahead.reset();
  }

  /** Goes to the item before or after the highlighted one, or to either end. It stops there. */
  move(intent: FocusIntent): void {
    const items = this.items();
    const current = this.current();
    if (current && items.includes(current)) this.highlight(focusTarget(items, current, intent, false));
    else this.highlight(intent === 'last' || intent === 'prev' ? items.at(-1) : items[0]);
  }

  /** Answers a key that moves the highlight or chooses its item, as a search field above the list hands it on. */
  answerKey(event: KeyboardEvent): boolean {
    const chooses = event.key === 'Enter' && !hasModifier(event);
    if (event.isComposing || !(chooses || ARROWS_AND_EDGES.includes(event.key))) return false;
    // A letter typed a moment ago may not be drawn yet, and the key is meant for the items it leads to.
    this.app.tick();
    const current = this.current();
    if (!chooses) this.move(focusIntent(event.key, 'vertical', 'ltr')!);
    else if (current) current.click();
    else return false;
    event.preventDefault();
    return true;
  }

  /** The same for a list that has the focus itself: a space chooses too, and letters lead to the item that starts with them. */
  answerListKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || this.answerKey(event)) return;
    if (event.key.length !== 1 || hasModifier(event)) return;
    if (event.key === ' ') {
      event.preventDefault();
      if (!this.typeahead.isSearching) {
        this.current()?.click();
        return;
      }
    }
    this.highlight(this.typeahead.next(event.key, this.items(), textOf, this.current()));
  }

  private movesFocus(): boolean {
    return this.options.movesFocus?.() ?? true;
  }
}

/** One item of an {@link ItemList}. A press, Enter and a space all arrive as its `click`. */
@Directive({
  selector: '[uiListItem]',
  host: {
    'data-reka-collection-item': '',
    'tabindex': '-1',
    '[attr.data-highlighted]': 'list().highlighted() === element ? "" : null',
    '[attr.data-disabled]': 'itemDisabled() ? "" : null',
    '[attr.aria-disabled]': 'itemDisabled() || null',
    '(focus)': 'list().highlight(element, { scroll: false })',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerleave)': 'onPointerLeave($event)',
  },
})
export class UiListItem {
  readonly list = input.required<ItemList>({ alias: 'uiListItem' });
  readonly itemDisabled = input<boolean | undefined>(false);

  protected readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected onPointerMove({ pointerType }: PointerEvent): void {
    if (pointerType !== 'mouse') return;
    const list = this.list();
    if (this.itemDisabled()) list.clear();
    else if (list.highlighted() !== this.element) list.highlight(this.element, { scroll: false });
  }

  protected onPointerLeave({ pointerType }: PointerEvent): void {
    const list = this.list();
    if (pointerType === 'mouse' && !list.keepsHighlight && list.highlighted() === this.element) list.clear();
  }
}
