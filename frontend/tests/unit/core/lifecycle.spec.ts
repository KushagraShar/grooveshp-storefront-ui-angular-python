// @vitest-environment jsdom
import { ApplicationRef, Component, createComponent } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { asyncSetup, onMounted } from '@core/lifecycle';
import { browserApp } from '@tests/helpers/browser-app';

describe('onMounted in an asyncSetup', () => {
  it('waits for what the setup waited for, and for its drawing', async () => {
    const answer = Promise.withResolvers<string>();
    const seen: (string | null)[] = [];

    @Component({ template: '@if (state(); as vm) { <p>{{ vm.text }}</p> }' })
    class Page {
      protected readonly state = asyncSetup(async () => {
        onMounted(() => seen.push(document.querySelector('p')?.textContent ?? null));
        return { text: await answer.promise };
      });
    }

    const { injector, settle } = await browserApp();
    const app = injector.get(ApplicationRef);
    const hostElement = document.body.appendChild(document.createElement('div'));
    app.attachView(createComponent(Page, { environmentInjector: app.injector, hostElement }).hostView);
    await settle();
    expect(seen).toEqual([]);

    answer.resolve('the order');
    await settle();
    expect(seen).toEqual(['the order']);
  });
});
