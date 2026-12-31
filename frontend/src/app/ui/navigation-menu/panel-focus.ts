import { focusFirst, tabbableCandidates } from '../core/overlay/focus-scope';

/**
 * The way of the focus into a panel and out of it. The panel stands behind the whole menu in the page, while a visitor who
 * uses Tab expects it right behind the button that opens it.
 */
export class PanelFocus {
  private putBack: (() => void) | undefined;

  enter(panel: HTMLElement, from: 'start' | 'end' = 'start'): void {
    this.putBack?.();
    this.putBack = undefined;
    const stops = tabbableCandidates(panel);
    focusFirst(from === 'start' ? stops : stops.reverse());
  }

  /** Makes Tab pass by what is in the panel: it would come there a second time, after the last item of the menu. */
  leave(panel: HTMLElement): void {
    const stops = tabbableCandidates(panel).map(element => ({ element, tabindex: element.getAttribute('tabindex') }));
    if (!stops.length) return;
    for (const { element } of stops) element.setAttribute('tabindex', '-1');
    this.putBack = () => {
      for (const { element, tabindex } of stops) {
        if (tabindex === null) element.removeAttribute('tabindex');
        else element.setAttribute('tabindex', tabindex);
      }
    };
  }
}
