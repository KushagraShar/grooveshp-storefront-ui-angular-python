import { afterEveryRender, Directive, ElementRef, inject, input } from '@angular/core';

/**
 * Lets the browser's own search find what a closed place holds, and open it
 * (`beforematch`), where the browser can; an accordion does so by itself. On
 * what stands in a panel of tabs it is the panel that closes. Such a place
 * still has a box, so the keyboard must be told to pass it.
 */
@Directive({ selector: '[appFindable]' })
export class Findable {
  readonly closes = input.required<boolean>({ alias: 'appFindable' });

  constructor() {
    const held = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Whoever closes it says no more than `hidden`, each time it does.
    afterEveryRender(() => {
      if (this.closes()) keepFindable(held);
    });
  }
}

function keepFindable(held: HTMLElement): void {
  const tab = held.closest<HTMLElement>('[role="tabpanel"]');
  const panel = held.parentElement === tab && tab ? tab : held;
  if (panel.hidden) panel.setAttribute('hidden', 'until-found');
  if (panel !== tab) return;
  if (panel.hidden) panel.removeAttribute('tabindex');
  else panel.setAttribute('tabindex', '0');
}
