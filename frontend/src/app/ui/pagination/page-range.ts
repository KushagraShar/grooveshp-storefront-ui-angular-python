export type PageRangeItem = { type: 'page'; value: number } | { type: 'ellipsis' };

const ELLIPSIS: PageRangeItem = { type: 'ellipsis' };
const pages = (from: number, to: number): PageRangeItem[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({ type: 'page', value: from + i }));

/**
 * The pages offered around `current`, with `siblings` on either side of it. With `edges` the first and the last page stay,
 * and dots stand for what is left out; the row then keeps one length wherever `current` is.
 */
export function pageRange(current: number, count: number, siblings: number, edges: boolean): PageRangeItem[] {
  const first = Math.max(current - siblings, 1);
  const last = Math.min(current + siblings, count);

  if (!edges) {
    const length = siblings * 2 + 1;
    if (count < length) return pages(1, count);
    if (current <= siblings + 1) return pages(1, length);
    if (count - current <= siblings) return pages(count - length + 1, count);
    return pages(first, last);
  }

  // Both edges, both dots and the current page beside its siblings.
  const length = Math.min(2 * siblings + 5, count) - 2;
  const dotsBefore = first > 3 && Math.abs(count - length) > 2;
  const dotsAfter = last < count - 2 && Math.abs(count - length) > 2;
  if (dotsBefore && dotsAfter) return [...pages(1, 1), ELLIPSIS, ...pages(first, last), ELLIPSIS, ...pages(count, count)];
  if (dotsAfter) return [...pages(1, length), ELLIPSIS, ...pages(count, count)];
  if (dotsBefore) return [...pages(1, 1), ELLIPSIS, ...pages(count - length + 1, count)];
  return pages(1, count);
}
