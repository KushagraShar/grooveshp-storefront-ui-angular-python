import { DestroyRef, Directive, ElementRef, Renderer2, effect, inject, input } from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import type { ClassValue } from './tv';

/**
 * Attributes and `onX` listeners a caller puts on the root element of a component that does not declare them, and `ref`, a
 * function that is given the element, and `null` once it goes.
 */
export type RootAttrs = Readonly<Record<string, unknown>>;

/** All a caller gave the root element, its class among them, to pass on as a whole. */
export function attrsOf(rootClass: ClassValue, attrs: RootAttrs | undefined): Record<string, unknown> {
  return rootClass ? { ...attrs, class: rootClass } : { ...attrs };
}

/** `onClick`, or `onClickCapture` for what must hear of it before the elements inside. */
const LISTENER = /^on([A-Z].*?)(Capture)?$/;

/** `aria-expanded="false"` says something, `disabled="false"` does not. */
const keepsFalse = (name: string) => name.startsWith('aria-') || name.startsWith('data-');

/** Puts {@link RootAttrs} on an element. `null`, `undefined` and `false` (but for aria-* and data-*) remove one. */
@Directive({ selector: '[uiAttrs]' })
export class UiAttrs implements AfterViewInit {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);

  readonly attrs = input<RootAttrs | null | undefined>(undefined, { alias: 'uiAttrs' });

  private readonly placed = new Map<string, { value: unknown; undo: () => void }>();

  constructor() {
    // Only what differs is touched: an element keeps its focus and its state while its caller draws again.
    const { placed } = this;
    effect(() => {
      const attrs = this.attrs() ?? {};
      for (const [name, { value, undo }] of placed) {
        if (attrs[name] === value) continue;
        undo();
        placed.delete(name);
      }
      for (const [name, value] of Object.entries(attrs)) {
        const undo = placed.has(name) ? undefined : this.place(name, value);
        if (undo) placed.set(name, { value, undo });
      }
    });
    inject(DestroyRef).onDestroy(() => placed.forEach(({ undo }) => undo()));
  }

  /**
   * The other directives of the element write their own attributes once after the effect has run: `aria-current` of a link,
   * say. What the caller gave goes over them.
   */
  ngAfterViewInit(): void {
    for (const [name, { value }] of this.placed) {
      if (!LISTENER.test(name) && name !== 'ref') this.setAttribute(name, value);
    }
  }

  private place(name: string, value: unknown): (() => void) | undefined {
    const [, event, capture] = LISTENER.exec(name) ?? [];
    if (event) {
      if (typeof value !== 'function') return undefined;
      // Angular takes an answer of `false` for `preventDefault()`, and here a caller's handler may answer anything.
      return this.renderer.listen(this.element, event.toLowerCase(), happened => void value(happened), { capture: !!capture });
    }
    if (name === 'ref' && typeof value === 'function') {
      value(this.element);
      return () => value(null);
    }
    if (value === null || value === undefined || (value === false && !keepsFalse(name))) return undefined;
    this.setAttribute(name, value);
    return () => this.renderer.removeAttribute(this.element, name);
  }

  private setAttribute(name: string, value: unknown): void {
    this.renderer.setAttribute(this.element, name, value === true && !keepsFalse(name) ? '' : String(value));
  }
}
