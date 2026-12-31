import { Directive, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { usePresence } from '../core/overlay/presence';

/** The panel of a tab: hidden while another tab is chosen, once its own exit animation has ended. */
@Directive({
  selector: '[uiTabPanel]',
  exportAs: 'uiTabPanel',
  host: {
    'role': 'tabpanel',
    'tabindex': '0',
    '[attr.data-state]': "selected() ? 'active' : 'inactive'",
    '[attr.hidden]': "present() ? null : ''",
    '[style.animation-duration]': "settled() ? null : '0s'",
  },
})
export class UiTabPanel {
  readonly selected = input.required<boolean>({ alias: 'uiTabPanel' });

  private readonly presence = usePresence(() => this.selected());
  readonly present = computed(() => this.presence.present());
  /** The panel that is open as the page arrives does not play its entrance. */
  protected readonly settled = signal(false);

  constructor() {
    this.presence.element.set(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement);
    afterNextRender(() => requestAnimationFrame(() => this.settled.set(true)));
  }
}
