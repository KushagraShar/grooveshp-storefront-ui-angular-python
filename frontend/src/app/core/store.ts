import type { EnvironmentInjector } from '@angular/core';
import { isWritableSignal, runInInjectionContext, untracked } from '@angular/core';
import { useApp } from './app-context';
import { appInjector } from './injector';
import { isServer } from './platform';

const STORES = new WeakMap<EnvironmentInjector, Map<string, unknown>>();

/**
 * State shared by the whole application: `setup` runs once per application (once per request on the server), and every caller
 * gets what it returned: signals to read, functions to change them. In the browser its signals start with what the server
 * put into them while it drew the page.
 */
export function defineStore<S extends object>(id: string, setup: () => S): () => S {
  return () => {
    const injector = appInjector();
    let stores = STORES.get(injector);
    if (!stores) STORES.set(injector, stores = new Map());
    if (!stores.has(id)) stores.set(id, untracked(() => runInInjectionContext(injector, () => travelling(id, setup()))));
    return stores.get(id) as S;
  };
}

/** Has the store's own signals sent with the page, or fills them with what came. What it computes needs no journey. */
function travelling<S extends object>(id: string, store: S): S {
  const { stores } = useApp().payload;
  const signals = Object.entries(store).filter(([, value]) => isWritableSignal(value));
  if (isServer) {
    stores[id] = Object.fromEntries(signals);
    return store;
  }
  const sent = stores[id] ?? {};
  for (const [name, own] of signals) {
    if (name in sent) own.set(sent[name]);
  }
  return store;
}
