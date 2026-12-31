import type { FailurePlace } from '@core/error-capture';

/**
 * Whether an error a component raised at `place` (`ErrorCapture`) left it
 * undrawn: its module, when that throws as it is evaluated (one that could not
 * be downloaded has stopped before: `useChunkFailureBoundary`), its setup, its
 * drawing, or the update that draws a change. One raised later, in a click
 * handler, a watcher or a hook, did not: what the visitor sees is still good.
 */
export function leavesUndrawn(place: FailurePlace): boolean {
  return place !== 'later';
}
