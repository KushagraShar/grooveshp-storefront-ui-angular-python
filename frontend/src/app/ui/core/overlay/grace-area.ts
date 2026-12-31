import { listen, runAll } from './dom';

interface Point { x: number; y: number }
export type Polygon = readonly Point[];

/** How long the way from one to the other may take. */
const PATIENCE = 300;

/**
 * Lets the pointer travel between a trigger and what it opened: leaving one starts the way, and `left` runs when the
 * pointer strays from it. Returns what stops the watching.
 */
export function watchGraceArea(trigger: HTMLElement, content: HTMLElement, options: { left: () => void; inTransit: (travelling: boolean) => void }): () => void {
  let area: Polygon | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arrive = () => {
    area = undefined;
    clearTimeout(timer);
    options.inTransit(false);
  };
  const depart = (event: PointerEvent, towards: HTMLElement) => {
    const from = (event.currentTarget as HTMLElement).getBoundingClientRect();
    area = hull([...exitPoints({ x: event.clientX, y: event.clientY }, from), ...corners(towards.getBoundingClientRect())]);
    options.inTransit(true);
    clearTimeout(timer);
    timer = setTimeout(() => options.inTransit(false), PATIENCE);
  };
  const listeners = [
    listen(trigger, 'pointerleave', event => depart(event, content)),
    listen(content, 'pointerleave', event => depart(event, trigger)),
    listen(document, 'pointermove', (event) => {
      if (!area || !(event.target instanceof Element)) return;
      if (trigger.contains(event.target) || content.contains(event.target)) {
        arrive();
        return;
      }
      if (isInPolygon({ x: event.clientX, y: event.clientY }, area) && !event.target.closest('[data-grace-area-trigger]')) return;
      arrive();
      options.left();
    }),
  ];
  return () => {
    clearTimeout(timer);
    runAll(listeners);
  };
}

/** Two points just inside `from`, on either side of where the pointer left it. */
function exitPoints({ x, y }: Point, from: DOMRect): Point[] {
  const distance = {
    left: Math.abs(from.left - x), right: Math.abs(from.right - x), top: Math.abs(from.top - y), bottom: Math.abs(from.bottom - y),
  };
  const nearest = Math.min(...Object.values(distance));
  if (nearest === distance.left) return [{ x: x + 1, y: y - 1 }, { x: x + 1, y: y + 1 }];
  if (nearest === distance.right) return [{ x: x - 1, y: y - 1 }, { x: x - 1, y: y + 1 }];
  if (nearest === distance.top) return [{ x: x - 1, y: y + 1 }, { x: x + 1, y: y + 1 }];
  return [{ x: x - 1, y: y - 1 }, { x: x + 1, y: y - 1 }];
}

function corners({ top, right, bottom, left }: DOMRect): Point[] {
  return [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
}

export function isInPolygon({ x, y }: Point, polygon: Polygon): boolean {
  let inside = false;
  polygon.forEach((to, i) => {
    const from = polygon.at(i - 1)!;
    if (to.y > y !== from.y > y && x < ((from.x - to.x) * (y - to.y)) / (from.y - to.y) + to.x) inside = !inside;
  });
  return inside;
}

/** The convex hull of some points (Andrew's monotone chain). */
function hull(points: Point[]): Polygon {
  const sorted = points.toSorted((a, b) => a.x - b.x || a.y - b.y);
  const half = (line: Point[]) => {
    const kept: Point[] = [];
    for (const point of line) {
      while (kept.length >= 2 && !turnsLeft(kept.at(-2)!, kept.at(-1)!, point)) kept.pop();
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

function turnsLeft(a: Point, b: Point, c: Point): boolean {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
}
