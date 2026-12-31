import { DOCUMENT, Injectable, inject } from '@angular/core';
import { EventManagerPlugin } from '@angular/platform-browser';
import type { ListenerOptions } from '@angular/core';

const MODIFIERS = ['capture', 'passive', 'once'] as const;
type Modifier = typeof MODIFIERS[number];
const isModifier = (part: string): part is Modifier => (MODIFIERS as readonly string[]).includes(part);

/** `(scroll.passive)`, `(click.capture)`: how a listener listens, written after the event. */
@Injectable()
export class EventModifiers extends EventManagerPlugin {
  constructor() {
    super(inject(DOCUMENT));
  }

  override supports(eventName: string): boolean {
    return eventName.split('.').slice(1).some(isModifier);
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type -- as Angular's own class says it
  override addEventListener(element: HTMLElement, eventName: string, handler: (event: Event) => void, options?: ListenerOptions): Function {
    const [name, ...rest] = eventName.split('.') as [string, ...string[]];
    const chosen = Object.fromEntries(rest.filter(isModifier).map(modifier => [modifier, true]));
    const others = rest.filter(part => !isModifier(part));
    // What is left, a key say, is Angular's own.
    if (others.length) return this.manager.addEventListener(element, [name, ...others].join('.'), handler, { ...options, ...chosen });
    element.addEventListener(name, handler, { ...options, ...chosen });
    return () => element.removeEventListener(name, handler, { capture: chosen['capture'] ?? false });
  }
}
