import { ElementRef, Injectable, inject } from '@angular/core';

/** Names a value a component hands to everything drawn inside it. */
export type ContextKey<T> = symbol & { readonly valueOf: () => symbol } & { __value?: T };

/**
 * What a component hands down (`provideContext`). A component that does lists it in its `providers`, so that each has its own
 * and finds the one around it.
 */
@Injectable()
export class ContextNode {
  private readonly around = inject(ContextNode, { optional: true, skipSelf: true });
  private readonly values = new Map<symbol, unknown>();
  /** The component this belongs to. */
  readonly element: unknown = inject(ElementRef).nativeElement;

  set(key: symbol, value: unknown): void {
    this.values.set(key, value);
  }

  /** `outside` skips the asking component's own values, as they are meant for what it holds. */
  find(key: symbol, outside: boolean): { value: unknown } | undefined {
    if (!outside && this.values.has(key)) return { value: this.values.get(key) };
    return this.around?.find(key, false);
  }
}

/** Hands `value` to every component inside the calling one, which has `ContextNode` in its providers. */
export function provideContext<T>(key: ContextKey<T>, value: T): void {
  const node = inject(ContextNode, { optional: true, self: true });
  if (!node) throw new Error(`${String(key)} is provided by a component without ContextNode in its providers`);
  node.set(key, value);
}

/** What the nearest component around the calling one provided under `key`, else the default (or what its factory makes). */
export function injectContext<T>(key: ContextKey<T>): T | undefined;
export function injectContext<T>(key: ContextKey<T>, fallback: () => T, asFactory: true): T;
export function injectContext<T, D>(key: ContextKey<T>, fallback: D): T | D;
export function injectContext(key: symbol, fallback?: unknown, asFactory = false): unknown {
  const own = inject(ContextNode, { optional: true, self: true });
  const node = own ?? inject(ContextNode, { optional: true });
  const found = node?.find(key, own !== null);
  if (found) return found.value;
  return asFactory ? (fallback as () => unknown)() : fallback;
}
