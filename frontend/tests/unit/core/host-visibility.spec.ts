// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Stands in for the browser's observer, which jsdom has none of. */
class BrowserObserver {
  static last: BrowserObserver;
  readonly watched = new Set<Element>();
  constructor(private readonly callback: IntersectionObserverCallback) {
    BrowserObserver.last = this;
  }
  observe(target: Element) { this.watched.add(target); }
  unobserve(target: Element) { this.watched.delete(target); }
  disconnect() { this.watched.clear(); }
  comesIntoView(target: Element) {
    this.callback([{ target, isIntersecting: true } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

async function observing(html: string) {
  // The class is built on the browser's own as the module is read.
  vi.resetModules();
  vi.stubGlobal('IntersectionObserver', BrowserObserver);
  const { letObserversSeeHosts } = await import('@core/host-visibility');
  letObserversSeeHosts();
  document.body.innerHTML = html;
  const seen: Element[] = [];
  const observer = new IntersectionObserver(entries => entries.filter(one => one.isIntersecting).forEach(one => seen.push(one.target)));
  const at = (id: string) => document.getElementById(id)!;
  return { observer, seen, at, browser: BrowserObserver.last };
}

describe('observers and components', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reports a component when what it draws comes into view', async () => {
    const { observer, seen, at, browser } = await observing(
      '<x-a id="host" data-host><x-b data-host><section id="drawn"></section></x-b></x-a>');
    observer.observe(at('host'));
    expect([...browser.watched]).toEqual([at('drawn')]);
    browser.comesIntoView(at('drawn'));
    expect(seen).toEqual([at('host')]);
  });

  it('watches the place of a component that draws nothing yet', async () => {
    const { observer, seen, at, browser } = await observing('<main id="place"><x-a id="host" data-host></x-a></main>');
    observer.observe(at('host'));
    browser.comesIntoView(at('place'));
    expect(seen).toEqual([at('host')]);
  });

  it('leaves other elements as they are', async () => {
    const { observer, seen, at, browser } = await observing('<p id="plain"></p>');
    observer.observe(at('plain'));
    browser.comesIntoView(at('plain'));
    expect(seen).toEqual([at('plain')]);
    observer.unobserve(at('plain'));
    expect(browser.watched.size).toBe(0);
  });

  it('keeps watching a box that another component stands for as well', async () => {
    const { observer, at, browser } = await observing(
      '<main id="place"><x-a id="one" data-host></x-a><x-a id="two" data-host></x-a></main>');
    observer.observe(at('one'));
    observer.observe(at('two'));
    observer.unobserve(at('one'));
    expect([...browser.watched]).toEqual([at('place')]);
  });
});
