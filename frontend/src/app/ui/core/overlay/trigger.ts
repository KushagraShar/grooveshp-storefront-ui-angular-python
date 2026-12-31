import { ElementRef, afterEveryRender, afterRenderEffect, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { cnMerge } from 'tailwind-variants';
import { isServer } from '@core/platform';
import type { RootAttrs } from '../attrs';
import { ServerFinish } from '../server-finish';
import { uniqueId } from './dom';

/** Marks the host of a component that makes a trigger of what it is put around. */
export const TRIGGER_HOST = 'data-trigger-host';

/** The classes an element was drawn with, where the server laid others over them. */
const OWN_CLASSES = 'data-own-class';

/**
 * The element a caller put between the tags of a component that needs a trigger: the first one that draws a box, looked
 * for through the hosts of Angular components. `undefined` when there is none.
 *
 * The component gives its host the attribute {@link TRIGGER_HOST}. One that draws a box around the trigger names that box
 * (`within`).
 */
export function projectedTrigger(within?: Signal<ElementRef<HTMLElement> | undefined>): Signal<HTMLElement | undefined> {
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const trigger = signal<HTMLElement | undefined>(undefined);
  const find = () => trigger.set(firstDrawn((within?.() ?? host).nativeElement));
  // The content is the caller's, so nothing here tells when it changes.
  if (isServer) inject(ServerFinish).add(find);
  else afterEveryRender(find);
  return trigger.asReadonly();
}

function firstDrawn(parent: Element): HTMLElement | undefined {
  for (const child of Array.from(parent.children)) {
    const drawn = child.hasAttribute('data-host') ? firstDrawn(child) : child as HTMLElement;
    if (drawn) return drawn;
  }
  return undefined;
}

/** Gives a trigger an id when its caller gave it none, for the panel that is named by it. */
export function identifyTrigger(trigger: Signal<HTMLElement | undefined>, prefix: string): void {
  const identify = () => {
    const element = trigger();
    if (element && !element.id) element.id = uniqueId(prefix);
  };
  if (isServer) inject(ServerFinish).add(identify);
  else afterRenderEffect(identify);
}

type TriggerListeners = { [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void };

export interface TriggerBinding {
  /** `undefined` and `null` take an attribute away. */
  attrs?: () => RootAttrs;
  listeners?: TriggerListeners;
  /** Classes laid over those of the element, which lose where they conflict. */
  classes?: () => string;
}

/**
 * Puts attributes, listeners and classes on an element drawn by somebody else, and takes them off again. With triggers
 * inside each other (a tooltip around a menu) the element is that of both, and `data-state` is the innermost one's.
 */
export function bindTrigger(trigger: Signal<HTMLElement | undefined>, { attrs, listeners = {}, classes }: TriggerBinding): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Returns the names it set. */
  const setAttributes = (element: HTMLElement) => {
    const isInnermost = element.closest(`[${TRIGGER_HOST}]`) === host;
    const set = Object.entries(attrs?.() ?? {})
      .filter(([name, value]) => value !== undefined && value !== null && (name !== 'data-state' || isInnermost));
    for (const [name, value] of set) element.setAttribute(name, String(value));
    return set.map(([name]) => name);
  };

  if (isServer) {
    inject(ServerFinish).add(() => {
      const element = trigger();
      if (!element) return;
      setAttributes(element);
      const added = classes?.();
      if (!added) return;
      if (!element.hasAttribute(OWN_CLASSES)) element.setAttribute(OWN_CLASSES, element.className);
      element.className = merged(element, added);
    });
    return;
  }

  if (attrs) afterRenderEffect((onCleanup) => {
    const element = trigger();
    if (!element) return;
    const names = setAttributes(element);
    onCleanup(() => names.forEach(name => element.removeAttribute(name)));
  });

  afterRenderEffect((onCleanup) => {
    const element = trigger();
    if (!element) return;
    for (const [type, handler] of Object.entries(listeners)) element.addEventListener(type, handler as EventListener);
    onCleanup(() => {
      for (const [type, handler] of Object.entries(listeners)) element.removeEventListener(type, handler as EventListener);
    });
  });

  if (classes) afterRenderEffect((onCleanup) => {
    const element = trigger();
    const added = classes();
    if (element && added) onCleanup(mergeClasses(element, added));
  });
}

const merged = (element: HTMLElement, added: string) => cnMerge(element.className, added)({ twMerge: true }) ?? '';

/** Lays classes over an element's own, as the `class` of a UI component is. Returns what restores them. */
function mergeClasses(element: HTMLElement, added: string): () => void {
  const drawnWith = element.getAttribute(OWN_CLASSES);
  if (drawnWith !== null) {
    element.className = drawnWith;
    element.removeAttribute(OWN_CLASSES);
  }
  const own = [...element.classList];
  element.className = merged(element, added);
  const now = new Set(element.classList);
  const gained = [...now].filter(name => !own.includes(name));
  const lost = own.filter(name => !now.has(name));
  return () => {
    element.classList.remove(...gained);
    element.classList.add(...lost);
  };
}
