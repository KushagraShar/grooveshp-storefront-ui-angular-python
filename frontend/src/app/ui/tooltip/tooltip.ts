import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, signal, untracked, viewChild } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { UiDynamic } from '../core/dynamic';
import { contentAttrs, contentPlacement } from '../core/overlay/content';
import type { FloatingContent } from '../core/overlay/content';
import { listen, runAll, uniqueId } from '../core/overlay/dom';
import { watchGraceArea } from '../core/overlay/grace-area';
import { openLayer } from '../core/overlay/layers';
import { UiPopper, UiPopperArrow } from '../core/overlay/popper';
import { UiPortal } from '../core/overlay/portal';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { bindTrigger, projectedTrigger } from '../core/overlay/trigger';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';
import { UiVisuallyHidden } from '../core/visually-hidden';
import { UiKbd } from '../kbd/kbd';
import { KBD_KEYS, PLATFORM_KEYS, isMac } from '../kbd/kbd-keys';
import theme from '../theme/tooltip';
import { TOOLTIP_DELAY, tooltips } from './tooltip-state';

/** A key as a word: `'meta'`, or the props of a {@link UiKbd}. */
export type TooltipKbd = string | { value?: string; color?: string; variant?: string; size?: string };

/**
 * A few words about the element between its tags, shown while the pointer rests on it or it has the focus.
 */
@Component({
  selector: 'ui-tooltip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiDynamic, UiPopper, UiPopperArrow, UiPortal, UiPresence, UiVisuallyHidden],
  host: { 'data-host': '', 'data-trigger-host': '' },
  template: `
    <ng-content />
    @if (presence.present()) {
      <ng-template uiPortal>
        <div [uiPopper]="trigger()" uiPopperName="tooltip" [uiPopperPlacement]="placement()">
          <div #panel data-slot="content" [attr.data-state]="state()" [uiPresence]="presence" [class]="styles().content({ class: ui()?.['content'] })" [uiAttrs]="attrs()">
            @if (text()) {
              <span data-slot="text" [class]="styles().text({ class: ui()?.['text'] })">{{ text() }}</span>
            }
            @if (keys().length) {
              <span data-slot="kbds" [class]="styles().kbds({ class: ui()?.['kbds'] })">
                @for (key of keys(); track $index) {
                  <ng-container [uiDynamic]="UiKbd" [uiDynamicProps]="key" />
                }
              </span>
            }
            @if (arrow()) {
              <ui-popper-arrow [rootClass]="styles().arrow({ class: ui()?.['arrow'] })" />
            }
            <span uiVisuallyHidden role="tooltip" [id]="contentId">{{ label() }}</span>
          </div>
        </div>
      </ng-template>
    }
  `,
})
export class UiTooltip {
  protected readonly UiKbd = UiKbd;

  readonly text = input<string>();
  readonly kbds = input<readonly TooltipKbd[]>();
  /** Where it stands, and attributes for it. */
  readonly content = input<FloatingContent>();
  readonly arrow = input<boolean>();
  /** How long the pointer rests on the trigger first. */
  readonly delayDuration = input<number>();
  readonly disabled = input<boolean>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  protected readonly state = signal<'closed' | 'delayed-open' | 'instant-open'>('closed');
  private readonly isOpen = computed(() => this.state() !== 'closed');
  protected readonly presence = usePresence(this.isOpen);
  protected readonly contentId = uniqueId('tooltip-content');
  protected readonly trigger = projectedTrigger();
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The press that is going on focuses the trigger too, which does not open it. */
  private isPressed = false;
  private isHovered = false;

  protected readonly placement = computed(() => contentPlacement(this.content(), { side: 'bottom', sideOffset: 8, collisionPadding: 8 }));
  protected readonly attrs = computed(() => contentAttrs(this.content()));
  protected readonly styles = componentTheme('tooltip', theme, () => ({ side: this.placement().side }));
  protected readonly keys = computed(() => (this.kbds() ?? []).map(key => ({
    size: cx(this.ui()?.['kbdsSize']) || this.styles().kbdsSize(),
    ...(typeof key === 'string' ? { value: key } : key),
  })));
  /** What a screen reader says of it. */
  protected readonly label = computed(() => [this.text(), ...this.keys().map(({ value }) => keyName(value))].filter(Boolean).join(' '));

  private readonly isDisabled = computed(() => this.disabled() || !(this.text() || this.kbds()?.length));

  constructor() {
    bindTrigger(this.trigger, {
      attrs: () => ({
        ...this.rootAttrs(),
        'aria-describedby': this.isOpen() ? this.contentId : undefined,
        'data-state': this.state(),
        'data-grace-area-trigger': '',
      }),
      listeners: {
        pointermove: event => this.onHover(event),
        pointerleave: () => {
          clearTimeout(this.timer);
          this.isHovered = false;
        },
        pointerdown: () => this.onPress(),
        click: this.close,
        focus: () => { if (!this.isPressed) this.show('instant-open'); },
        blur: this.close,
      },
      classes: () => cx(this.rootClass()),
    });
    afterRenderEffect((onCleanup) => {
      const panel = this.panel()?.nativeElement;
      const trigger = this.trigger();
      if (panel && trigger) onCleanup(untracked(() => this.watchPanel(panel, trigger)));
    });
    onDestroy(this.close);
  }

  protected readonly close = (): void => {
    clearTimeout(this.timer);
    if (!untracked(this.isOpen)) return;
    this.state.set('closed');
    tooltips.closed(this.close);
  };

  private show(state: 'delayed-open' | 'instant-open'): void {
    clearTimeout(this.timer);
    if (this.isDisabled()) return;
    this.state.set(state);
    tooltips.opened(this.close);
  }

  private onHover({ pointerType }: PointerEvent): void {
    if (pointerType === 'touch' || this.isHovered || tooltips.inTransit) return;
    this.isHovered = true;
    if (tooltips.isQuick) this.show('instant-open');
    else this.timer = setTimeout(() => this.show('delayed-open'), this.delayDuration() ?? TOOLTIP_DELAY);
  }

  private onPress(): void {
    this.close();
    this.isPressed = true;
    listen(document, 'pointerup', () => setTimeout(() => { this.isPressed = false; }, 1), { once: true });
  }

  /** What closes an open tooltip, besides its trigger. Returns what stops the watching. */
  private watchPanel(panel: HTMLElement, trigger: HTMLElement): () => void {
    const steps = [
      openLayer(panel, {
        dismiss: this.close,
        handlers: () => ({ ...this.content(), onFocusOutside: event => event.preventDefault() }),
      }),
      watchGraceArea(trigger, panel, { left: this.close, inTransit: (travelling) => { tooltips.inTransit = travelling; } }),
      listen(window, 'scroll', (event) => {
        if (event.target instanceof Node && event.target.contains(trigger)) this.close();
      }, { capture: true }),
      listen(panel, 'pointermove', ({ pointerType, clientX, clientY }) => {
        // The trigger of another tooltip under this one is meant, not this tooltip.
        if (pointerType === 'touch') return;
        const covered = document.elementsFromPoint(clientX, clientY).filter(element => !panel.contains(element));
        if (covered.some(element => (element.closest('[data-grace-area-trigger]') ?? trigger) !== trigger)) this.close();
      }),
    ];
    return () => {
      runAll(steps);
      tooltips.inTransit = false;
    };
  }
}

function keyName(key: string | undefined): string | undefined {
  if (!key) return undefined;
  const names = PLATFORM_KEYS[key];
  return names ? names[isMac() ? 'macos' : 'other'] : KBD_KEYS[key] || key;
}

export type TooltipProps = InputsOf<UiTooltip>;
