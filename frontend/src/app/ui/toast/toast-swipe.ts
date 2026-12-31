import { Directive, ElementRef, inject, input, output } from '@angular/core';

export type SwipeDirection = 'up' | 'right' | 'down' | 'left';

interface Distance {
  x: number;
  y: number;
}

/** How far a toast is dragged before letting go throws it away. */
const THRESHOLD = 50;
/** How far the pointer moves before it is a drag, and not a press. */
const SLACK = { touch: 10, other: 2 };

/**
 * Lets a toast be dragged off the page, in one direction only. The stylesheet moves it, by the state in `data-swipe` and the
 * distance in `--reka-toast-swipe-*`.
 */
@Directive({
  selector: '[uiToastSwipe]',
  host: {
    '[attr.data-swipe-direction]': 'direction()',
    '(pointerdown)': 'onDown($event)',
    '(pointermove)': 'onMove($event)',
    '(pointerup)': 'onUp($event)',
  },
})
export class UiToastSwipe {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly direction = input.required<SwipeDirection>({ alias: 'uiToastSwipe' });
  readonly swiped = output();

  private start: Distance | undefined;
  private dragged: Distance | undefined;

  protected onDown(event: PointerEvent): void {
    if (event.button === 0) this.start = { x: event.clientX, y: event.clientY };
  }

  protected onMove(event: PointerEvent): void {
    if (!this.start) return;
    const x = event.clientX - this.start.x;
    const y = event.clientY - this.start.y;
    const distance = this.along(x, y);
    const slack = event.pointerType === 'touch' ? SLACK.touch : SLACK.other;
    if (this.dragged) {
      this.dragged = distance;
      this.mark('move', distance);
    }
    else if (this.isFar(distance, slack)) {
      this.dragged = distance;
      this.mark('start');
      (event.target as Element).setPointerCapture(event.pointerId);
    }
    // The pointer went another way, to select a text or to scroll.
    else if (Math.abs(x) > slack || Math.abs(y) > slack) this.start = undefined;
  }

  protected onUp(event: PointerEvent): void {
    const target = event.target as Element;
    if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
    const distance = this.dragged;
    this.start = undefined;
    this.dragged = undefined;
    if (!distance) return;
    // Letting go of a drag presses nothing.
    this.element.addEventListener('click', click => click.preventDefault(), { once: true });
    if (!this.isFar(distance, THRESHOLD)) {
      this.mark('cancel');
      return;
    }
    this.mark('end', distance);
    this.swiped.emit();
  }

  /** The part of a movement that goes in the direction of the swipe. */
  private along(x: number, y: number): Distance {
    switch (this.direction()) {
      case 'left': return { x: Math.min(x, 0), y: 0 };
      case 'right': return { x: Math.max(x, 0), y: 0 };
      case 'up': return { x: 0, y: Math.min(y, 0) };
      case 'down': return { x: 0, y: Math.max(y, 0) };
    }
  }

  private isFar({ x, y }: Distance, limit: number): boolean {
    return Math.abs(x) + Math.abs(y) > limit;
  }

  private mark(phase: 'start' | 'move' | 'cancel' | 'end', distance?: Distance): void {
    this.element.setAttribute('data-swipe', phase);
    if (phase === 'start') return;
    for (const axis of ['x', 'y'] as const) {
      for (const kind of ['move', 'end']) this.element.style.removeProperty(`--reka-toast-swipe-${kind}-${axis}`);
      if (distance) this.element.style.setProperty(`--reka-toast-swipe-${phase}-${axis}`, `${distance[axis]}px`);
    }
  }
}
