/** The part of the request event a render marks itself degraded on. */
export interface DegradableEvent {
  context: { degradedRender?: boolean };
}

/**
 * Mark the render in progress as a fallback that must reach no cache:
 * the page cache, the edge and the browser. It only records the fact:
 * the status is left alone, since an error page's status is read from it.
 * `src/server.ts` passes the mark on and the backend acts on it
 * (`backend/app/gateway/pages.py`).
 */
export function markDegradedRender(event: DegradableEvent): void {
  event.context.degradedRender = true;
}
