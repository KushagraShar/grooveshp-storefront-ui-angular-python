/** On a component's transparent element (`data-host`) that draws nothing: all there is in it are others of its kind, or none. */
const MARK = 'data-void';

const isHost = (element: Element): boolean => element.hasAttribute('data-host');

/** Sets or takes the mark of a component's element; true when that changed something. */
function mark(host: Element): boolean {
  const isVoid = Array.from(host.children).every(child => child.hasAttribute(MARK));
  if (isVoid === host.hasAttribute(MARK)) return false;
  if (isVoid) host.setAttribute(MARK, '');
  else host.removeAttribute(MARK);
  return true;
}

/** Marks the components in `root` that draw nothing, the inner ones first. */
export function markVoidHosts(root: ParentNode): void {
  Array.from(root.querySelectorAll('[data-host]')).reverse().forEach(mark);
}

/** Marks one component, and those around it as long as that changes what they draw. */
function markUpwards(element: Element): void {
  for (let host: Element | null = element; host && isHost(host) && mark(host);) host = host.parentElement;
}

/**
 * Keeps the marks right while the page changes. The style sheet reads them (`postcss/see-through-hosts.mjs`): a component
 * that draws nothing takes no part in "the first child", "every child but the last" and the like. An observer hears of a
 * change before the browser paints it. The server marks the page it sends itself.
 */
export function keepVoidHostsMarked(): void {
  const observer = new MutationObserver((changes) => {
    const added = changes.flatMap(({ addedNodes }) => Array.from(addedNodes)).filter(node => node instanceof Element);
    added.forEach(markVoidHosts);
    [...added, ...new Set(changes.map(({ target }) => target as Element))].forEach(markUpwards);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}
