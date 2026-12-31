/**
 * Whether the browser could start the app, decided at `app:beforeMount`.
 *
 * When a chunk the app starts from cannot be downloaded (a dropped
 * connection), the start goes on to the first navigation and would draw
 * anyway, over the page the server already rendered: an error page, or an
 * empty one where the route middleware and `error.ts` read an i18n that
 * never set up (storefront#609). That rendered page is complete and its
 * links are plain links, so it is what the visitor keeps: the guard stops
 * `app:beforeMount`, before anything is drawn over it.
 *
 * On a page the server rendered without an error, the start counts as failed
 * when either holds:
 * - the plugin chain was cut: its last plugin did not run
 *   (`plugins/startup-complete.ts`). A plugin that throws stops the chain
 *   there;
 * - the client set `payload.error` while it started, as when the first
 *   navigation (`core/start.ts`) cannot load the page, layout or middleware
 *   chunks: the chain ran to its end and the app still has a failure to show.
 *
 * A page the server rendered as an error, and a page it did not render, are
 * left to the app.
 */
export function createStartupGuard(renderedWithoutError: boolean) {
  let pluginsRan = false;
  let mounting = false;
  let firstError: unknown;
  return {
    /** The last plugin of the chain ran. */
    markPluginsRan() {
      pluginsRan = true;
    },
    /** `app:error`: keeps the first error as the cause of a failed start. */
    onAppError(error: unknown) {
      firstError ??= error;
    },
    /**
     * What broke the start, for the reports of the errors that follow from
     * it: the first error while the app starts, and after a failed start,
     * whose page never mounts. Nothing once the app mounts.
     */
    startupError(): unknown {
      return mounting ? undefined : firstError;
    },
    /** `app:beforeMount`, told whether the client set `payload.error`: throws to keep the rendered page. */
    onBeforeMount(clientError: boolean) {
      if (renderedWithoutError && (!pluginsRan || clientError)) throw new StartupFailedError(firstError);
      mounting = true;
    },
  };
}

export class StartupFailedError extends Error {
  override name = 'StartupFailedError';

  constructor(cause: unknown) {
    super('The app could not start in this browser; the server-rendered page stays as it is', { cause });
  }
}
