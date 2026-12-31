// @vitest-environment jsdom
import { Component } from '@angular/core';
import { createComponent } from '@angular/core';
import type { EnvironmentInjector } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { useId } from '@core/id';
import { browserApp } from '@tests/helpers/browser-app';

@Component({ selector: 'app-two-ids', template: '' })
class TwoIds {
  readonly heading = useId();
  readonly text = useId();
}

describe('useId in the browser', () => {
  let draw: (hostElement?: Element) => TwoIds;

  beforeEach(async () => {
    const { injector } = await browserApp();
    draw = (hostElement) =>
      createComponent(TwoIds, { environmentInjector: injector as EnvironmentInjector, hostElement }).instance;
  });

  const fromServer = (ids: string) => {
    const host = document.createElement('app-two-ids');
    host.setAttribute('data-ids', ids);
    return host;
  };

  it('takes the ids the server left on the element, in whatever order the parts go live', () => {
    const late = draw(fromServer('v-7 v-8'));
    const early = draw(fromServer('v-1 v-2'));

    expect([early.heading, early.text]).toEqual(['v-1', 'v-2']);
    expect([late.heading, late.text]).toEqual(['v-7', 'v-8']);
  });

  it('makes ids of its own for the rest, none of which the server can have given', () => {
    const { heading, text } = draw();

    expect(heading).toMatch(/^b-\d+$/);
    expect(text).not.toBe(heading);
  });
});
