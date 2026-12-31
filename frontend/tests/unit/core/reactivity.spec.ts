// @vitest-environment jsdom
import { inject, runInInjectionContext, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppCore } from '@core/app-context';
import { effectScope, hasChanged, watch } from '@core/reactivity';
import { browserApp } from '@tests/helpers/browser-app';

describe('watch', () => {
  it('may end the scope it is in, at once or later', async () => {
    const { injector, settle } = await browserApp();
    for (const allowed of [signal(true), signal(false)]) {
      const seen: boolean[] = [];
      runInInjectionContext(injector, () => {
        const scope = effectScope(true);
        scope.run(() => watch(allowed, (now) => {
          seen.push(now);
          if (now) scope.stop();
        }, { immediate: true }));
        // What follows still finds its services.
        expect(inject(AppCore)).toBeDefined();
      });
      allowed.set(true);
      await settle();
      allowed.set(false);
      await settle();
      expect(seen.at(-1)).toBe(true);
      expect(seen.filter(Boolean)).toHaveLength(1);
    }
  });
});

describe('hasChanged', () => {
  it('turns true with the first change after it was read, for good', () => {
    const language = signal('el');
    const links = signal(['a']);
    const changed = hasChanged(language, links);

    language.set('en');
    expect(changed()).toBe(false);
    language.set('en');
    expect(changed()).toBe(false);
    links.set(['a']);
    expect(changed()).toBe(true);
    links.set(['b']);
    expect(changed()).toBe(true);
  });
});
