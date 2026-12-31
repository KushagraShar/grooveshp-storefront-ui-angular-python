/** How long after a key the next one still adds to the same search. */
const MEMORY = 1000;

/** Picks an item of a list by the first letters of its text, typed one after the other. */
export class Typeahead {
  private typed = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Whether a search is going on, so that a space belongs to it. */
  get isSearching(): boolean {
    return this.typed !== '';
  }

  /** Adds a key and returns the item it leads to, or `undefined` for the current one or none. */
  next<T>(key: string, items: readonly T[], textOf: (item: T) => string, current?: T): T | undefined {
    this.typed += key;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.typed = ''; }, MEMORY);

    // The same letter again and again goes from one item that starts with it to the next.
    const repeated = [...this.typed].every(letter => letter === this.typed[0]);
    const search = (repeated ? this.typed[0]! : this.typed).toLowerCase();
    const from = Math.max(current === undefined ? -1 : items.indexOf(current), 0);
    const inOrder = [...items.slice(from), ...items.slice(0, from)];
    const candidates = search.length === 1 ? inOrder.filter(item => item !== current) : inOrder;
    const match = candidates.find(item => textOf(item).toLowerCase().startsWith(search));
    return match === current ? undefined : match;
  }

  reset(): void {
    clearTimeout(this.timer);
    this.typed = '';
  }
}
