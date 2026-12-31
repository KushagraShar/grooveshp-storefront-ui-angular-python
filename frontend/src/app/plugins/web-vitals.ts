import { definePlugin, onAppReady } from '@core/app-context';
import { useEventListener } from '@core/browser';
import { log } from '@core/log';
import { useRouter } from '@core/routing/router';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { buildInpReport, createPressLog, INP_REPORTED_RATINGS, routeAt } from '@app/utils/inp-report';
import type { RouteSpan } from '@app/utils/inp-report';

/**
 * A page's slow interaction into the logs (`log.source:client`,
 * `action:client:inp`), with what made it slow.
 *
 * Field data such as CrUX gives a store's INP and nothing else: not the page,
 * the element or the script. web-vitals'
 * attribution build measures INP the way Chrome does and says, for the
 * interaction that set it, what was interacted with, how long each phase
 * took (input delay, processing, presentation) and, where the browser has
 * the Long Animation Frames API, which script ran longest.
 *
 * web-vitals reports the page's INP once, when the page is hidden or
 * unloaded, so a page sends at most one event, and only when its INP is
 * not good (`INP_REPORTED_RATINGS`). It goes out at `warn` to the client log,
 * whose ingest keeps every warning (`backend/app/api/client_log.py`), and
 * `backend/app/core/client_event_redaction.py` cuts it back to the `InpReport`
 * allowlist before it is printed.
 *
 * The library loads once the app is ready, in a chunk of its own, so it
 * adds nothing to the entry chunk the page parses before hydrating. It
 * reads the browser's buffered event and long-animation-frame entries, so
 * a slow interaction from before it loaded is still seen. Presses are noted
 * from the start (`createPressLog`), for an interaction whose element is
 * gone by the time web-vitals reads it.
 */
export default definePlugin(() => {
  // A staff member's work in the page builder is not a shopper's
  // interaction to measure (`useBuilderSurface`).
  if (useBuilderSurface()) return;
  const router = useRouter();
  const spans: RouteSpan[] = [{ since: 0, name: String(router.currentRoute().name ?? '') }];
  router.afterEach((to) => {
    spans.push({ since: performance.now(), name: String(to.name ?? '') });
  });
  const presses = createPressLog();
  useEventListener(window, ['pointerdown', 'keydown'], presses.record, { capture: true, passive: true });

  onAppReady(async () => {
    const { onINP } = await import('web-vitals/attribution');
    onINP((metric) => {
      if (!INP_REPORTED_RATINGS.has(metric.rating)) return;
      const route = routeAt(spans, metric.attribution.interactionTime);
      const pressed = presses.targetAt(metric.attribution.interactionTime);
      log.warn({ action: 'client:inp', inp: buildInpReport(metric, route, window.location.origin, pressed) });
    });
  });
});
