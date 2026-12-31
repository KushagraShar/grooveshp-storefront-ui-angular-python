// @vitest-environment jsdom
import { computed, runInInjectionContext, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { defineStore } from '@core/store';
import { browserApp } from '@tests/helpers/browser-app';

const useBasket = defineStore('basket', () => {
  const items = signal<string[]>([]);
  const isOpen = signal(false);
  return { items, isOpen, count: computed(() => items().length), empty: () => items.set([]) };
});

describe('defineStore, in the browser', () => {
  it('starts with what the server put into the store', async () => {
    const { app, injector } = await browserApp();
    app.payload.stores = { basket: { items: ['cable'], count: 7 } };

    const basket = runInInjectionContext(injector, useBasket);
    expect([basket.items(), basket.count(), basket.isOpen()]).toEqual([['cable'], 1, false]);
  });

  it('gives every caller the same store, and starts empty on a page without one', async () => {
    const { injector } = await browserApp();
    const [one, other] = runInInjectionContext(injector, () => [useBasket(), useBasket()]);
    expect(one).toBe(other);
    expect(one!.items()).toEqual([]);
  });
});
