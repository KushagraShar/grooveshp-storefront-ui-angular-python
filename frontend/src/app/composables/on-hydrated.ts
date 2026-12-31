import { nextRender, onBeforeMount } from '@core/lifecycle';

/**
 * Runs `run` once the component's own markup is live: right after the server's
 * is taken over, or after it is first drawn in the browser. `onMounted` can come
 * later: a page is shown only once all of its parts are there, while what the
 * server drew takes clicks and text already. Never runs on the server.
 */
export function onHydrated(run: () => void): void {
  // A component is drawn in one go, so the next drawing done is its own.
  onBeforeMount(() => void nextRender(run));
}
