import { ElementRef, Injectable, inject } from '@angular/core';
import { injectApp, isInInjectionContext } from './injector';
import { isServer } from './platform';

@Injectable({ providedIn: 'root' })
class IdCounter {
  private last = 0;
  next(): number {
    return this.last++;
  }
}

/** On a component's element in the server's HTML: the ids it was given, in the order it asked for them. */
const GIVEN = 'data-ids';
/** The ids of the server's HTML that the browser's component has not asked for yet. */
const left = new WeakMap<Element, string[]>();

function hostElement(): Element | undefined {
  const host: unknown = isInInjectionContext() ? inject(ElementRef, { optional: true })?.nativeElement : undefined;
  return (host as Node | undefined)?.nodeType === 1 ? host as Element : undefined;
}

function givenByServer(host: Element): string | undefined {
  let ids = left.get(host);
  if (!ids) {
    ids = host.getAttribute(GIVEN)?.split(' ') ?? [];
    left.set(host, ids);
    host.removeAttribute(GIVEN);
  }
  return ids.shift();
}

/**
 * An id for an element, the same on the server and in the browser that takes its page over.
 *
 * Counting alone would not do: parts of a page go live late, or never, so the browser meets them in another order. So the
 * server leaves the ids on the component's element, and an id that is the browser's own looks different from all of them.
 */
export function useId(): string {
  const host = hostElement();
  if (!isServer) return (host && givenByServer(host)) ?? `b-${injectApp(IdCounter).next()}`;
  const id = `v-${injectApp(IdCounter).next()}`;
  host?.setAttribute(GIVEN, [host.getAttribute(GIVEN), id].filter(Boolean).join(' '));
  return id;
}
