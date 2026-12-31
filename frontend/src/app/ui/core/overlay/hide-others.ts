/** How many open overlays hide an element. */
const hiddenBy = new WeakMap<Element, number>();
/** Elements that were `aria-hidden` of their own accord, and stay so. */
const hiddenAnyway = new WeakSet<Element>();

/**
 * Hides everything but `target` from assistive technology, as a modal overlay must: `aria-hidden` on whatever stands
 * beside it or beside one of its ancestors. Live regions keep speaking. Returns what undoes it.
 */
export function hideOthers(target: Element): () => void {
  const kept = new Set<Element>([target, ...document.body.querySelectorAll('[aria-live], script')]);
  const aroundKept = new Set<Node>();
  for (const element of kept) {
    for (let node: Node | null = element; node && !aroundKept.has(node); node = node.parentNode) aroundKept.add(node);
  }

  const hidden: Element[] = [];
  const hideBeside = (parent: Element) => {
    for (const child of parent.children) {
      if (kept.has(child)) continue;
      if (aroundKept.has(child)) hideBeside(child);
      else hidden.push(child);
    }
  };
  hideBeside(document.body);

  for (const element of hidden) {
    const count = hiddenBy.get(element) ?? 0;
    hiddenBy.set(element, count + 1);
    if (count > 0) continue;
    const own = element.getAttribute('aria-hidden');
    if (own !== null && own !== 'false') hiddenAnyway.add(element);
    else element.setAttribute('aria-hidden', 'true');
  }

  return () => {
    for (const element of hidden) {
      const count = hiddenBy.get(element)! - 1;
      hiddenBy.set(element, count);
      if (count > 0 || hiddenAnyway.delete(element)) continue;
      element.removeAttribute('aria-hidden');
    }
  };
}
