import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';
import type { Dialog } from '../core/overlay/dialog';

/** The drawer's easing, for what is let go of. */
const EASE = '.5s cubic-bezier(.32,.72,0,1)';
/** Pixels per millisecond from which a flick downwards closes the drawer, however short. */
const CLOSING_SPEED = 0.4;
/** How much of its height a drawer is pulled down to be closed. */
const CLOSING_SHARE = 0.25;
/** How long the drawer stays put after it opened, while its animation runs. */
const OPENING_TIME = 500;
/** How long after its content was scrolled back to the top a drag still belongs to the content. */
const SCROLL_PAUSE = 100;

interface Drag {
  from: number;
  since: number;
  /** Whether the drawer follows the finger already, or its content may still want to scroll. */
  moving: boolean;
}

/** Lets a drawer be pulled down and away. Upwards it gives way a little and comes back. */
@Directive({
  selector: '[uiDrawerDrag]',
  host: {
    '(pointerdown)': 'press($event)',
    '(pointermove)': 'follow($event)',
    '(pointerup)': 'letGo($event)',
  },
})
export class UiDrawerDrag {
  readonly dialog = input.required<Dialog>({ alias: 'uiDrawerDrag' });
  readonly dismissible = input.required<boolean>();

  private readonly drawer = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private drag: Drag | undefined;
  private openedAt = 0;
  private scrolledAt = 0;

  constructor() {
    afterRenderEffect(() => {
      if (!this.dialog().isOpen()) return;
      this.openedAt = Date.now();
      // It may have been opened again while it was leaving from where it was pulled to.
      this.style({ transform: '', transition: '' }, { opacity: '', transition: '' });
    });
  }

  protected press(event: PointerEvent): void {
    const target = event.target as Element;
    if (!this.dismissible() || !this.drawer.contains(target)) return;
    target.setPointerCapture(event.pointerId);
    this.drag = { from: event.clientY, since: Date.now(), moving: false };
  }

  protected follow(event: PointerEvent): void {
    if (!this.drag) return;
    const pulled = event.clientY - this.drag.from;
    if (!this.drag.moving && !this.isFree(event.target as Element, pulled)) return;
    this.drag.moving = true;
    if (pulled < 0) {
      const givesWay = Math.min(-8 * (Math.log(1 - pulled) - 2), 0);
      this.style({ transform: `translate3d(0, ${givesWay}px, 0)`, transition: 'none' }, { transition: 'none' });
      return;
    }
    const share = pulled / this.drawer.getBoundingClientRect().height;
    this.style({ transform: `translate3d(0, ${pulled}px, 0)`, transition: 'none' }, { opacity: `${1 - share}`, transition: 'none' });
  }

  protected letGo(event: PointerEvent): void {
    const drag = this.drag;
    this.drag = undefined;
    const offset = this.offset();
    if (!drag?.moving || !offset) return;
    const pulled = event.clientY - drag.from;
    const speed = Math.abs(pulled) / (Date.now() - drag.since);
    const visible = Math.min(this.drawer.getBoundingClientRect().height, window.innerHeight);
    if (pulled >= 0 && (speed > CLOSING_SPEED || offset >= visible * CLOSING_SHARE)) this.dialog().close();
    else this.style({ transform: 'translate3d(0, 0, 0)', transition: `transform ${EASE}` }, { opacity: '1', transition: `opacity ${EASE}` });
  }

  /** Whether a drag from `target` moves the drawer, and not what is scrolled in it or selected. Only one downwards starts to. */
  private isFree(target: Element, pulled: number): boolean {
    const now = Date.now();
    if (target.closest('[data-vaul-no-drag]') || now - this.openedAt < OPENING_TIME) return false;
    if (this.offset() > 0) return true;
    if (window.getSelection()?.toString()) return false;
    if (pulled < 0 || now - this.scrolledAt < SCROLL_PAUSE) {
      this.scrolledAt = now;
      return false;
    }
    for (let element: Element | null = target; element && element !== this.drawer.parentElement; element = element.parentElement) {
      if (element.scrollHeight > element.clientHeight && element.scrollTop !== 0) {
        this.scrolledAt = now;
        return false;
      }
    }
    return true;
  }

  /** How far down the drawer stands. */
  private offset(): number {
    const { transform } = getComputedStyle(this.drawer);
    return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
  }

  private style(drawer: Partial<CSSStyleDeclaration>, overlay: Partial<CSSStyleDeclaration>): void {
    Object.assign(this.drawer.style, drawer);
    const behind = this.dialog().overlay.element();
    if (behind) Object.assign(behind.style, overlay);
  }
}
