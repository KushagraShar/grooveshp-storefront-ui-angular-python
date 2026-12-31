/** The boxes `element` stands for: its own, or for a component's transparent element (`data-host`) those it draws. */
function boxesOf(element: Element): Element[] {
  return element.hasAttribute('data-host') ? [...element.children].flatMap(boxesOf) : [element];
}

/** The nearest element around `element` that has a box. */
function boxAround(element: Element): Element | null {
  const parent = element.parentElement;
  return parent?.hasAttribute('data-host') ? boxAround(parent) : parent;
}

/**
 * An observer that sees components. Angular waits for the first element of a `@defer (…; hydrate on viewport)` to come into
 * view, and here that is a component's own element, which takes no room (`styles/hosts.css`): the browser never reports it.
 * This one watches what the component draws, or the place it stands in while it draws nothing, and reports the component.
 */
class HostIntersectionObserver extends IntersectionObserver {
  /** What is watched for each element that was asked for. */
  private readonly boxes = new Map<Element, readonly Element[]>();

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    super((entries, observer) => callback(entries.flatMap(entry => this.inNameOfTargets(entry)), observer), options);
  }

  override observe(target: Element): void {
    const drawn = boxesOf(target);
    const boxes = drawn.length ? drawn : [boxAround(target)].filter(box => box !== null);
    this.boxes.set(target, boxes);
    boxes.forEach(box => super.observe(box));
  }

  override unobserve(target: Element): void {
    const boxes = this.boxes.get(target) ?? [];
    this.boxes.delete(target);
    const stillWatched = new Set([...this.boxes.values()].flat());
    boxes.filter(box => !stillWatched.has(box)).forEach(box => super.unobserve(box));
  }

  override disconnect(): void {
    this.boxes.clear();
    super.disconnect();
  }

  private inNameOfTargets(entry: IntersectionObserverEntry): IntersectionObserverEntry[] {
    const targets = [...this.boxes].filter(([, boxes]) => boxes.includes(entry.target)).map(([target]) => target);
    // The entry's own values are getters, which only answer on the entry itself.
    return targets.map(target => (target === entry.target ? entry : new Proxy(entry, {
      get: (of, key) => (key === 'target' ? target : Reflect.get(of, key, of) as unknown),
    })));
  }
}

/** Has to run before Angular starts, which builds its observers from the global class. */
export function letObserversSeeHosts(): void {
  window.IntersectionObserver = HostIntersectionObserver;
}
