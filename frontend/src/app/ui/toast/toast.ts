import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, effect, input, output, signal, untracked, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { onDestroy } from '@core/lifecycle';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiButton } from '../button/button';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { UiDynamic } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { listen } from '../core/overlay/dom';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { UiProgress } from '../progress/progress';
import theme from '../theme/toast';
import { CloseTimer } from './close-timer';
import { UiToastSwipe } from './toast-swipe';
import type { SwipeDirection } from './toast-swipe';
import type { ToastAction } from './use-toast';

/** A short message that closes by itself. `useToast()` makes them; `UiToaster` stacks them. */
@Component({
  selector: 'ui-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiButton, UiDynamic, UiIcon, UiProgress, UiToastSwipe],
  host: { 'data-host': '' },
  templateUrl: './toast.html',
})
export class UiToast {
  protected readonly closeIcon = useAppConfig().ui.icons['close'];
  protected readonly t = useLocale().t;
  protected readonly titleText = computed(() => {
    const title = this.title();
    return typeof title === 'function' ? title() : title;
  });
  protected readonly Avatar = UiAvatar;
  protected readonly Button = UiButton;

  /** A function is read each time it is drawn, so its words can follow the page's language. */
  readonly title = input<string | (() => string)>();
  readonly description = input<string>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly color = input<string>();
  readonly actions = input<readonly ToastAction[]>();
  /** A button that closes it. */
  readonly close = input(true, { transform: orDefault(true) });
  /** A bar that shows the time left. */
  readonly progress = input(true, { transform: orDefault(true) });
  /** Milliseconds until it closes by itself; 0 for never. */
  readonly duration = input(5000, { transform: orDefault(5000) });
  readonly open = input(true, { transform: orDefault(true) });
  /** Stops the time, while the visitor is at the toasts or away from the page. */
  readonly held = input<boolean>();
  readonly swipeDirection = input('right', { transform: orDefault<SwipeDirection>('right') });
  readonly rootClass = input<ClassValue>();
  readonly rootStyle = input<Readonly<Record<string, string | number>>>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();
  readonly openChange = output<boolean>();

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  /** Its own height, for the stack it stands in. */
  readonly height = signal(0);
  private readonly timer = new CloseTimer(() => this.openChange.emit(false));
  /** How much of its time is left, in percent. */
  protected readonly percentLeft = computed(() => Math.round((this.timer.left() / this.duration()) * 100));
  protected readonly hasProgress = computed(() => this.progress() && this.open() && this.duration() > 0 && this.timer.left() > 0);
  /** Computed, not made in the template: new handlers with each drawing would call for the next drawing. */
  protected readonly buttons = computed(() => this.actions()?.map(action => this.actionProps(action)) ?? []);
  protected readonly styles = componentTheme('toast', theme, () => ({ color: this.color(), orientation: 'vertical', title: !!this.title() }));

  constructor() {
    effect(() => {
      this.timer.set(this.open() ? this.duration() : 0);
      if (!untracked(this.held)) this.timer.run();
    });
    effect(() => {
      if (this.held()) this.timer.hold();
      else this.timer.run();
    });
    onDestroy(() => this.timer.hold());
    afterRenderEffect(() => {
      this.title();
      this.description();
      this.actions();
      this.height.set(this.measure());
    });
    // Escape sends every toast away, wherever the focus is.
    onDestroy(listen(window, 'keydown', (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) this.openChange.emit(false);
    }));
  }

  protected dismiss(event: MouseEvent): void {
    event.stopPropagation();
    const root = this.root().nativeElement;
    // Closed by a key: the focus stays among the toasts and not on a button that goes away.
    const isByKey = (event as PointerEvent).pointerType === '';
    if (isByKey && root.contains(document.activeElement)) root.closest('ol')?.focus();
    this.openChange.emit(false);
  }

  private actionProps({ closeOnClick = true, onClick, ...action }: ToastAction) {
    return {
      size: 'xs',
      color: this.color(),
      ...action,
      onClick: (event: MouseEvent) => {
        const answer = onClick?.(event);
        if (closeOnClick) this.dismiss(event);
        return answer;
      },
    };
  }

  /** As tall as its content, also in a stack that shows only an edge of it. */
  private measure(): number {
    const root = this.root().nativeElement;
    const { height } = root.style;
    root.style.height = 'auto';
    const measured = Number.parseFloat(getComputedStyle(root).height);
    root.style.height = height;
    return measured;
  }
}

export type ToastProps = InputsOf<UiToast>;
