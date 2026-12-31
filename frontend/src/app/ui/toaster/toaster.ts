import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, effect, input, signal, viewChild, viewChildren } from '@angular/core';
import { onDestroy, useMounted } from '@core/lifecycle';
import type { InputsOf } from '../core/component-inputs';
import { useLocale } from '../core/locale';
import { listen, runAll } from '../core/overlay/dom';
import { focusFirst, tabbableCandidates } from '../core/overlay/focus-scope';
import { addLayerBranch } from '../core/overlay/layers';
import { UiPortal } from '../core/overlay/portal';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiVisuallyHidden } from '../core/visually-hidden';
import theme from '../theme/toaster';
import { UiToast } from '../toast/toast';
import type { SwipeDirection } from '../toast/toast-swipe';
import { useToast } from '../toast/use-toast';
import type { Toast } from '../toast/use-toast';

export type ToasterPosition = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`;

/** Leads from anywhere to the toasts. */
const HOTKEY = 'F8';
/** Between two toasts, in pixels. */
const GAP = 16;
const SWIPES: Readonly<Record<ToasterPosition, SwipeDirection>> = {
  'top-left': 'left', 'top-center': 'up', 'top-right': 'right', 'bottom-left': 'left', 'bottom-center': 'down', 'bottom-right': 'right',
};

/** The corner of the page where the toasts of `useToast()` stand, the last one in front. `UiApp` has one. */
@Component({
  selector: 'ui-toaster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPortal, UiToast, UiVisuallyHidden],
  host: { 'data-host': '' },
  templateUrl: './toaster.html',
})
export class UiToaster {
  protected readonly t = useLocale().t;
  private readonly service = useToast();
  protected readonly toasts = this.service.toasts;
  protected readonly mounted = useMounted();
  protected readonly hotkey = HOTKEY;

  readonly position = input('bottom-right', { transform: orDefault<ToasterPosition>('bottom-right') });
  /** How long a toast stays that says nothing about it, in milliseconds. */
  readonly duration = input(5000, { transform: orDefault(5000) });
  /** Whether the toasts stand below each other; otherwise they lie on a pile, until the pointer or the focus is there. */
  readonly expand = input(true, { transform: orDefault(true) });
  readonly progress = input(true, { transform: orDefault(true) });
  readonly max = input(5, { transform: orDefault(5) });
  readonly rootClass = input<ClassValue>();
  readonly ui = input<UiOverrides>();

  private readonly region = viewChild<ElementRef<HTMLElement>>('region');
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly head = viewChild<ElementRef<HTMLElement>>('head');
  private readonly tail = viewChild<ElementRef<HTMLElement>>('tail');
  private readonly drawn = viewChildren(UiToast);

  private readonly hasPointer = signal(false);
  private readonly hasFocus = signal(false);
  private readonly hasVisibleFocus = signal(false);
  private readonly isAway = signal(false);
  protected readonly isHeld = computed(() => this.hasPointer() || this.hasFocus() || this.isAway());
  protected readonly isExpanded = computed(() => this.expand() || this.hasPointer() || this.hasVisibleFocus());

  protected readonly swipeDirection = computed(() => SWIPES[this.position()]);
  protected readonly styles = componentTheme('toaster', theme, () => ({ position: this.position(), swipeDirection: this.swipeDirection() }));
  private readonly heights = computed(() => this.drawn().map(toast => toast.height()));
  protected readonly viewportStyle = computed(() => {
    const isAtTop = this.position().startsWith('top');
    return {
      '--scale-factor': '0.05',
      '--translate-factor': isAtTop ? '1px' : '-1px',
      '--gap': isAtTop ? `${GAP}px` : `-${GAP}px`,
      '--front-height': `${this.heights().at(-1) ?? 0}px`,
      '--height': `${this.heightFrom(0)}px`,
    };
  });

  constructor() {
    effect(() => this.service.max.set(this.max()));
    // A toast that goes away takes the focus and the pointer with it, and not every browser says so.
    afterRenderEffect(() => {
      if (!this.toasts().length) this.hasPointer.set(false);
      if (!this.viewport()?.nativeElement.contains(document.activeElement)) this.hasFocus.set(false);
    });
    // Using a toast does not count as a press outside an open dialog.
    afterRenderEffect((onCleanup) => {
      const region = this.region()?.nativeElement;
      if (region) onCleanup(addLayerBranch(region));
    });
    afterRenderEffect((onCleanup) => {
      if (!this.mounted()) return;
      const listeners = [
        listen(window, 'blur', () => this.isAway.set(true)),
        listen(window, 'focus', () => this.isAway.set(false)),
        listen(window, 'keydown', (event) => {
          if (event.key === HOTKEY) this.viewport()?.nativeElement.focus();
        }),
      ];
      onCleanup(() => runAll(listeners));
    });
    onDestroy(() => this.service.max.set(5));
  }

  protected toastStyle(index: number): Record<string, string | number> {
    const isExpanded = this.isExpanded();
    return {
      '--index': index,
      '--before': this.toasts().length - 1 - index,
      '--offset': this.heightFrom(index + 1),
      '--scale': isExpanded ? '1' : 'calc(1 - var(--before) * var(--scale-factor))',
      '--translate': isExpanded ? 'calc(var(--offset) * var(--translate-factor))' : 'calc(var(--before) * var(--gap))',
      '--transform': 'translateY(var(--translate)) scale(var(--scale))',
    };
  }

  /** `repeats` starts one of two equal animations in turn: the same one would not run again. */
  protected toastAttrs(index: number, repeats: number) {
    const isExpanded = this.isExpanded();
    return {
      'data-slot': 'base',
      'data-collapsed': !isExpanded,
      'data-front': !isExpanded && index === this.toasts().length - 1,
      'data-pulsing': repeats ? (repeats % 2 ? 'odd' : 'even') : undefined,
    };
  }

  /** What a screen reader says of a toast. */
  protected spoken({ title, description, actions = [] }: Toast): string {
    return [this.t('toaster.label'), title, description, ...actions.map(({ label }) => label)].filter(Boolean).join(' ');
  }

  protected onOpenChange({ id, 'onUpdate:open': tell }: Toast, open: boolean): void {
    tell?.(open);
    if (!open) this.service.remove(id);
  }

  protected onPointer(isInside: boolean): void {
    this.hasPointer.set(isInside);
  }

  protected onFocusIn(event: FocusEvent): void {
    this.hasFocus.set(true);
    this.hasVisibleFocus.set((event.target as Element).matches(':focus-visible'));
  }

  protected onFocusOut({ relatedTarget }: FocusEvent): void {
    if (this.viewport()?.nativeElement.contains(relatedTarget as Node | null)) return;
    this.hasFocus.set(false);
    this.hasVisibleFocus.set(false);
  }

  /** Tab goes from the last toast, which is in front, to the older ones. */
  protected onTab(event: Event): void {
    const { shiftKey: isBackwards, altKey, ctrlKey, metaKey } = event as KeyboardEvent;
    if (altKey || ctrlKey || metaKey) return;
    if (isBackwards && event.target === this.viewport()?.nativeElement) {
      this.head()?.nativeElement.focus();
      return;
    }
    const candidates = this.tabStops(isBackwards);
    if (focusFirst(candidates.slice(candidates.indexOf(document.activeElement as HTMLElement) + 1))) event.preventDefault();
    // On to what follows the toasts in the page: the browser goes there itself from here.
    else (isBackwards ? this.head() : this.tail())?.nativeElement.focus();
  }

  /** The focus came from the page to one end of the toasts. */
  protected enter({ relatedTarget }: FocusEvent, isBackwards: boolean): void {
    if (!this.viewport()?.nativeElement.contains(relatedTarget as Node | null)) focusFirst(this.tabStops(isBackwards));
  }

  private tabStops(isBackwards: boolean): HTMLElement[] {
    const toasts = [...this.viewport()?.nativeElement.children ?? []].map(({ firstElementChild }) => firstElementChild as HTMLElement);
    const newestFirst = toasts.toReversed().flatMap(toast => [toast, ...tabbableCandidates(toast)]);
    return isBackwards ? newestFirst.reverse() : newestFirst;
  }

  private heightFrom(index: number): number {
    return this.heights().slice(index).reduce((sum, height) => sum + height + GAP, 0);
  }
}

export type ToasterProps = InputsOf<UiToaster>;
