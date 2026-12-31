import { ChangeDetectionStrategy, Component, Directive, ElementRef, afterRenderEffect, inject, input, output } from '@angular/core';
import { arrow, autoUpdate, computePosition, flip, hide, limitShift, offset, shift, size } from '@floating-ui/dom';
import type { Middleware, MiddlewareState, Padding, Placement, ReferenceElement } from '@floating-ui/dom';
import type { ClassValue } from '../tv';
import { cx } from '../tv';
import { useLocale } from '../locale';

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Align = 'start' | 'center' | 'end';

/** Where a floating panel stands against its anchor. */
export interface PopperPlacement {
  side?: Side;
  /** Distance from the anchor. */
  sideOffset?: number;
  align?: Align;
  alignOffset?: number;
  /** Moves the panel to where it fits: to the other side, or along the anchor. */
  avoidCollisions?: boolean;
  /** Room kept between the panel and the edges of the window. */
  collisionPadding?: Padding;
  /** `partial` lets the panel leave the window with its anchor; `always` keeps it in. */
  sticky?: 'partial' | 'always';
  /** Hides the panel once its anchor is scrolled out of sight. */
  hideWhenDetached?: boolean;
  /** Fits the panel on its preferred side by covering the anchor, before it tries the other side. */
  prioritizePosition?: boolean;
  /** Follows the anchor on every frame, for one that moves by an animation. */
  updatePositionStrategy?: 'optimized' | 'always';
}

const OPPOSITE: Record<Side, Side> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };
const ARROW_TRANSFORM: Record<Side, string> = {
  top: 'translateY(100%)',
  right: 'translateY(50%) rotate(90deg) translateX(-50%)',
  bottom: 'rotate(180deg)',
  left: 'translateY(50%) rotate(-90deg) translateX(50%)',
};
const ARROW_ORIGIN: Record<Side, string> = { top: '', right: '0 0', bottom: 'center 0', left: '100% 0' };

/**
 * The box that floats beside an anchor. Its only child is the panel itself, which gets `data-side`, `data-align` and the
 * `--reka-<name>-*` variables the themes size and animate it with.
 *
 * ```html
 * <div [uiPopper]="trigger()" uiPopperName="popover" [uiPopperPlacement]="{ side: 'bottom', sideOffset: 8 }">
 *   <div [class]="styles().content()">...</div>
 * </div>
 * ```
 */
@Directive({
  selector: '[uiPopper]',
  host: {
    'data-reka-popper-content-wrapper': '',
    '[attr.dir]': 'dir()',
    'style': 'position: fixed; left: 0; top: 0; min-width: max-content; transform: translate(0, -200%)',
  },
})
export class UiPopper {
  readonly anchor = input.required<ReferenceElement | undefined>({ alias: 'uiPopper' });
  /** The name in the panel's variables: `popover` gives `--reka-popover-content-available-height` and so on. */
  readonly name = input.required<string>({ alias: 'uiPopperName' });
  readonly placement = input<PopperPlacement>({}, { alias: 'uiPopperPlacement' });
  /** The panel has its first position. */
  readonly placed = output<void>();

  protected readonly dir = useLocale().dir;
  private readonly box = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private isPlaced = false;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const anchor = this.anchor();
      const placement = this.placement();
      const panel = this.box.firstElementChild as HTMLElement | null;
      if (!anchor || !panel) return;
      if (!this.isPlaced) this.prepare(panel);
      let current = true;
      const stop = autoUpdate(anchor, this.box, () => void this.place(anchor, panel, placement, () => current), {
        animationFrame: placement.updatePositionStrategy === 'always',
      });
      onCleanup(() => {
        current = false;
        stop();
      });
    });
  }

  private prepare(panel: HTMLElement): void {
    const name = this.name();
    // An entering panel would animate from where it is not yet.
    panel.style.animation = 'none';
    for (const [variable, source] of Object.entries({
      [`--reka-${name}-content-transform-origin`]: '--reka-popper-transform-origin',
      [`--reka-${name}-content-available-width`]: '--reka-popper-available-width',
      [`--reka-${name}-content-available-height`]: '--reka-popper-available-height',
      [`--reka-${name}-trigger-width`]: '--reka-popper-anchor-width',
      [`--reka-${name}-trigger-height`]: '--reka-popper-anchor-height',
    })) panel.style.setProperty(variable, `var(${source})`);
    this.box.style.zIndex = getComputedStyle(panel).zIndex;
  }

  private async place(anchor: ReferenceElement, panel: HTMLElement, options: PopperPlacement, isCurrent: () => boolean): Promise<void> {
    const { box } = this;
    const arrowBox = panel.querySelector<HTMLElement>(':scope > [data-popper-arrow]');
    const { side = 'bottom', align = 'center' } = options;
    const { x, y, placement, middlewareData } = await computePosition(anchor, box, {
      strategy: 'fixed',
      placement: (align === 'center' ? side : `${side}-${align}`) as Placement,
      middleware: middleware(options, arrowBox, this.dir() === 'rtl'),
    });
    if (!isCurrent()) return;

    const ratio = window.devicePixelRatio || 1;
    const round = (value: number) => Math.round(value * ratio) / ratio;
    const [placedSide, placedAlign] = sideAndAlign(placement);
    box.style.transform = `translate(${round(x)}px, ${round(y)}px)`;
    if (ratio >= 1.5) box.style.willChange = 'transform';
    box.style.setProperty('--reka-popper-transform-origin', middlewareData['transformOrigin']?.['value'] as string);
    const detached = middlewareData.hide?.referenceHidden ?? false;
    box.style.visibility = detached ? 'hidden' : '';
    box.style.pointerEvents = detached ? 'none' : '';
    panel.dataset['side'] = placedSide;
    panel.dataset['align'] = placedAlign;
    if (arrowBox) {
      const at = middlewareData.arrow;
      Object.assign(arrowBox.style, {
        left: at?.x ? `${at.x}px` : '',
        top: at?.y ? `${at.y}px` : '',
        right: '',
        bottom: '',
        [OPPOSITE[placedSide]]: '0px',
        transformOrigin: ARROW_ORIGIN[placedSide],
        transform: ARROW_TRANSFORM[placedSide],
        visibility: at?.centerOffset === 0 ? '' : 'hidden',
      });
    }
    if (this.isPlaced) return;
    this.isPlaced = true;
    panel.style.animation = '';
    this.placed.emit();
  }
}

function middleware(options: PopperPlacement, arrowBox: HTMLElement | null, rtl: boolean): Middleware[] {
  const { sideOffset = 0, alignOffset = 0, avoidCollisions = true, collisionPadding = 0, sticky = 'partial', prioritizePosition = false } = options;
  const overflow = { padding: collisionPadding };
  return [
    offset({ mainAxis: sideOffset + (arrowBox?.offsetHeight ?? 0), alignmentAxis: alignOffset }),
    prioritizePosition && avoidCollisions && flip(overflow),
    avoidCollisions && shift({ mainAxis: true, crossAxis: prioritizePosition, limiter: sticky === 'partial' ? limitShift() : undefined, ...overflow }),
    !prioritizePosition && avoidCollisions && flip(overflow),
    size({
      ...overflow,
      apply: ({ elements, rects, availableWidth, availableHeight }) => {
        const { style } = elements.floating;
        style.setProperty('--reka-popper-available-width', `${availableWidth}px`);
        style.setProperty('--reka-popper-available-height', `${availableHeight}px`);
        style.setProperty('--reka-popper-anchor-width', `${rects.reference.width}px`);
        style.setProperty('--reka-popper-anchor-height', `${rects.reference.height}px`);
      },
    }),
    arrowBox && arrow({ element: arrowBox }),
    { name: 'transformOrigin', fn: (state: MiddlewareState) => ({ data: { value: transformOrigin(state, arrowBox, rtl) } }) },
    options.hideWhenDetached && hide({ strategy: 'referenceHidden', ...overflow }),
  ].filter(step => !!step);
}

/** The point the panel grows from: its arrow, or without one the edge by its anchor. */
function transformOrigin({ placement, rects, middlewareData }: MiddlewareState, arrowBox: HTMLElement | null, rtl: boolean): string {
  const [side, align] = sideAndAlign(placement);
  const at = middlewareData.arrow;
  const hasArrow = arrowBox !== null && at?.centerOffset === 0;
  const arrowHeight = hasArrow ? arrowBox.offsetHeight : 0;
  const vertical = side === 'top' || side === 'bottom';
  const edge = { start: vertical && rtl ? '100%' : '0%', center: '50%', end: vertical && rtl ? '0%' : '100%' }[align];
  const along = hasArrow ? `${(vertical ? at?.x ?? 0 : at?.y ?? 0) + arrowBox.offsetWidth / 2}px` : edge;
  switch (side) {
    case 'top': return `${along} ${rects.floating.height + arrowHeight}px`;
    case 'bottom': return `${along} ${-arrowHeight}px`;
    case 'left': return `${rects.floating.width + arrowHeight}px ${along}`;
    case 'right': return `${-arrowHeight}px ${along}`;
  }
}

function sideAndAlign(placement: Placement): [Side, Align] {
  const [side, align = 'center'] = placement.split('-');
  return [side as Side, align as Align];
}

/** The arrow of a floating panel, which points at its anchor. A direct child of the panel. */
@Component({
  selector: 'ui-popper-arrow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // It is this element that is placed, so it is a box and not `display: contents` like other hosts.
  host: { 'data-popper-arrow': '', 'style': 'display: block; position: absolute' },
  template: `
    <svg data-slot="arrow" width="10" height="5" viewBox="0 0 12 6" preserveAspectRatio="none" style="display: block" [class]="classes()">
      <path d="M0 0L4.58579 4.58579C5.36683 5.36683 6.63316 5.36684 7.41421 4.58579L12 0" />
    </svg>
  `,
})
export class UiPopperArrow {
  readonly rootClass = input<ClassValue>();

  protected classes(): string {
    return cx(this.rootClass());
  }
}
