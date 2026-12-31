import { DestroyRef, Directive, ElementRef, afterNextRender, afterRenderEffect, computed, inject, input, signal, untracked } from '@angular/core';
import { listen } from './overlay/dom';
import { usePresence } from './overlay/presence';
import type { Presence } from './overlay/presence';

/**
 * A panel that folds away under its title: measured, so that its opening and closing can be
 * animated between nothing and its own height, and hidden once it is closed.
 *
 * ```html
 * <div uiCollapse #panel="uiCollapse" [collapseOpen]="open()" [collapseUnmount]="true" (collapseFound)="toggle()">
 *   @if (panel.drawn()) { ... }
 * </div>
 * ```
 */
@Directive({
  selector: '[uiCollapse]',
  exportAs: 'uiCollapse',
  host: {
    '[attr.hidden]': 'hidden()',
    '[attr.data-state]': 'state()',
    '[style.--reka-collapsible-content-height]': 'height()',
    '[style.--reka-collapsible-content-width]': 'width()',
  },
})
export class UiCollapse {
  readonly open = input.required<boolean>({ alias: 'collapseOpen' });
  /** Whether what it holds is taken out of the page while it is closed; else the browser's own search finds it there. */
  readonly unmount = input(true, { alias: 'collapseUnmount' });
  /** Called when the browser's own search opens it. */
  readonly found = input<() => void>(undefined, { alias: 'collapseFound' });

  private readonly destroyed = inject(DestroyRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly rect = signal({ width: 0, height: 0 });
  /** What is open as the page arrives stands there without unfolding. */
  private readonly settled = signal(false);
  private readonly presence: Presence;

  /** Whether what it holds is in the page. */
  readonly drawn = computed(() => !this.unmount() || this.presence.present());
  protected readonly hidden = computed(() => (this.presence.present() ? null : this.unmount() ? '' : 'until-found'));
  protected readonly state = computed(() => (this.open() ? (this.settled() ? 'open' : null) : 'closed'));
  protected readonly height = computed(() => `${this.rect().height}px`);
  protected readonly width = computed(() => `${this.rect().width}px`);

  constructor() {
    // First: the presence compares animations, once the measuring has put this one back.
    this.measureOnChange();
    this.presence = usePresence(() => this.open());
    this.presence.element.set(this.element);
    afterNextRender(() => {
      requestAnimationFrame(() => this.settled.set(true));
      const stop = listen(this.element, 'beforematch' as 'click', () => requestAnimationFrame(() => this.found()?.()));
      this.destroyed.onDestroy(stop);
    });
  }

  private measureOnChange(): void {
    let own: { transitionDuration: string; animationName: string } | undefined;
    afterRenderEffect(() => {
      this.open();
      this.presence.present();
      const { style } = this.element;
      own ??= { transitionDuration: style.transitionDuration, animationName: style.animationName };
      // Its own height, not that of the frame an animation is in.
      style.transitionDuration = '0s';
      style.animationName = 'none';
      const { width, height } = this.element.getBoundingClientRect();
      if (untracked(this.settled) || !untracked(this.open)) Object.assign(style, own);
      this.rect.set({ width, height });
    });
  }
}
