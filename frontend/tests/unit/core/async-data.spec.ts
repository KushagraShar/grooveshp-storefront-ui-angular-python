// @vitest-environment jsdom
import { createEnvironmentInjector, runInInjectionContext, signal } from '@angular/core';
import type { EnvironmentInjector } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { useAsyncData } from '@core/async-data';
import { browserApp } from '@tests/helpers/browser-app';

describe('useAsyncData, when its key changes', () => {
  it('loads what the new key names, though nobody has read it yet', async () => {
    const { injector, settle } = await browserApp();
    const page = signal(1);
    const load = vi.fn(async () => `page ${page()}`);
    const { data, status } = runInInjectionContext(injector, () => useAsyncData(() => `list-${page()}`, load));
    await settle();
    expect(data()).toBe('page 1');

    page.set(2);
    await settle();

    expect(load).toHaveBeenCalledTimes(2);
    expect(data()).toBe('page 2');
    expect(status()).toBe('success');
  });

  it('keeps two readers of one key on the same answer, whichever of them moves first', async () => {
    const { injector, settle } = await browserApp();
    const page = signal(1);
    const ask = () => useAsyncData(() => `list-${page()}`, async () => `page ${page()}`);
    // Components, which forget what nobody reads any more.
    const [one, other] = [1, 2].map(() => createEnvironmentInjector([], injector as EnvironmentInjector));
    const first = runInInjectionContext(one!, ask);
    const second = runInInjectionContext(other!, ask);
    await settle();

    for (const next of [2, 1, 3]) {
      page.set(next);
      await settle();
      expect([first.data(), second.data()]).toEqual([`page ${next}`, `page ${next}`]);
    }

    one!.destroy();
    page.set(4);
    await settle();
    expect(second.data()).toBe('page 4');
  });

  it('keeps the old answer in sight until the new one is there', async () => {
    const { injector, settle } = await browserApp();
    const page = signal(1);
    let answer = (_text: string) => {};
    const component = createEnvironmentInjector([], injector as EnvironmentInjector);
    const { data, pending } = runInInjectionContext(component, () =>
      useAsyncData(() => `list-${page()}`, () => new Promise<string>((resolve) => { answer = resolve; }), { default: () => 'nothing' }));
    await settle();
    expect(data()).toBe('nothing');
    answer('page 1');
    await settle();

    page.set(2);
    await settle();
    expect([data(), pending()]).toEqual(['page 1', false]);
    // It only says so when the answer takes its time.
    await vi.waitFor(() => expect(pending()).toBe(true));
    expect(data()).toBe('page 1');

    answer('page 2');
    await settle();
    expect([data(), pending()]).toEqual(['page 2', false]);
  });

  it('loads nothing with `watch: false`', async () => {
    const { injector, settle } = await browserApp();
    const page = signal(1);
    const load = vi.fn(async () => page());
    runInInjectionContext(injector, () => useAsyncData(() => `list-${page()}`, load, { watch: false }));
    await settle();
    page.set(2);
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('useAsyncData, when something it watches changes', () => {
  it('loads once for all readers of the key', async () => {
    const { injector, settle } = await browserApp();
    const filter = signal('all');
    const load = vi.fn(async () => filter());
    const readers = runInInjectionContext(injector, () => [1, 2, 3].map(() => useAsyncData('list', load, { watch: [filter] })));
    await settle();
    load.mockClear();

    filter.set('new');
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    expect(readers.map(({ data }) => data())).toEqual(['new', 'new', 'new']);
  });

  it('loads once when its key changes with it', async () => {
    const { injector, settle } = await browserApp();
    const page = signal(1);
    const load = vi.fn(async () => page());
    runInInjectionContext(injector, () => useAsyncData(() => `list-${page()}`, load, { watch: [page] }));
    await settle();
    load.mockClear();

    page.set(2);
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('useAsyncData, switched on and off', () => {
  it('loads only when it is told to while `enabled`, and stops when it no longer is', async () => {
    const { injector, settle } = await browserApp();
    const enabled = signal(false);
    const given: AbortSignal[] = [];
    const { status, refresh } = runInInjectionContext(injector, () =>
      useAsyncData('list', (_app, options) => new Promise(() => given.push(options.signal)), { enabled }));
    await settle();
    enabled.set(true);
    await settle();
    expect(given).toHaveLength(0);

    void refresh();
    expect([given.length, status()]).toEqual([1, 'pending']);
    enabled.set(false);
    await settle();
    expect([given[0]!.aborted, status()]).toEqual([true, 'idle']);
  });
});
