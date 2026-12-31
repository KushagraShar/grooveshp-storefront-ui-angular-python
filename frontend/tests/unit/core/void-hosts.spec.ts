// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { keepVoidHostsMarked, markVoidHosts } from '@core/void-hosts';

const marked = () => [...document.querySelectorAll('[data-void]')].map(host => host.id);
const at = (id: string) => document.getElementById(id)!;
/** Observers are told of changes in a microtask. */
const settled = () => Promise.resolve();

function element(html: string): Element {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild!;
}

describe('components that draw nothing', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('are marked, and so are those that hold nothing else', () => {
    document.body.innerHTML = `
      <div id="box"></div>
      <x-a id="empty" data-host></x-a>
      <x-a id="outer" data-host><x-b id="inner" data-host><!----></x-b></x-a>
      <x-a id="drawing" data-host><x-b id="beside" data-host></x-b><x-b id="around" data-host><p></p></x-b></x-a>`;
    markVoidHosts(document);
    expect(marked()).toEqual(['empty', 'outer', 'inner', 'beside']);
  });

  describe('while the page changes', () => {
    beforeAll(keepVoidHostsMarked);

    it('lose the mark all the way up once one of them draws', async () => {
      document.body.innerHTML = '<x-a id="outer" data-host><x-b id="inner" data-host></x-b></x-a>';
      await settled();
      expect(marked()).toEqual(['outer', 'inner']);
      at('inner').append(document.createElement('p'));
      await settled();
      expect(marked()).toEqual([]);
    });

    it('get it back once nothing is left', async () => {
      document.body.innerHTML = '<x-a id="outer" data-host><x-b id="inner" data-host><p></p></x-b></x-a>';
      await settled();
      at('inner').replaceChildren();
      await settled();
      expect(marked()).toEqual(['outer', 'inner']);
    });

    it('are marked as they come', async () => {
      document.body.innerHTML = '<x-a id="outer" data-host></x-a>';
      await settled();
      at('outer').append(element('<x-b id="new" data-host><x-c id="deep" data-host></x-c></x-b>'));
      await settled();
      expect(marked()).toEqual(['outer', 'new', 'deep']);
      at('outer').append(element('<x-b id="seen" data-host><p></p></x-b>'));
      await settled();
      expect(marked()).toEqual(['new', 'deep']);
    });

    it('leave the elements of the page alone', async () => {
      document.body.innerHTML = '<div id="box"><x-a id="empty" data-host></x-a></div>';
      await settled();
      expect(marked()).toEqual(['empty']);
    });
  });
});
