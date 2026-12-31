import { signal } from '@angular/core';
import { nextRender, onDestroy } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { isChunkLoadError, serializeClientError } from '@app/utils/client-errors';
import { UI_LOADERS } from '@app/utils/ui-components';

/** The scripts a window is drawn with; the browser asks for each once. */
const load = (type: string) =>
  Promise.all([import('@app/components/page-section/window').then((m) => m.PageSectionWindow), UI_LOADERS[type]!()]);

/**
 * Opening a window at the press of a button, which waits for its script. Not
 * asked for sooner: a script that cannot be had loads the page again
 * (`chunk-reload.ts`), which nobody's pointer may do in passing. Where the
 * page has been loaded again already, `failed` is told. The button has the
 * focus when the window opens, whichever browser this is (Safari gives a
 * pressed button none), and gets it back when it closes. A window closes when
 * the page goes elsewhere, as by a link in it.
 */
export function useWindowOpening(type: () => string | undefined, failed: () => void) {
  const opened = signal(false);
  /** Opened once: the window stays then, closed, so it can leave as it came. */
  const asked = signal(false);
  const loading = signal(false);
  const opener = signal<HTMLElement | undefined>(undefined);
  const route = useRoute();
  let request = 0;

  function cancel() {
    request++;
    loading.set(false);
    opened.set(false);
  }

  async function ask(event: MouseEvent): Promise<void> {
    const name = type();
    if (name === undefined || loading()) return;
    const current = ++request;
    opener.set(event.currentTarget as HTMLElement);
    loading.set(true);
    try {
      await load(name);
    } catch (error) {
      if (!isChunkLoadError(serializeClientError(error))) throw error;
      if (current === request) failed();
      return;
    } finally {
      if (current === request) loading.set(false);
    }
    // The button was off while it waited, and one that is off takes no focus.
    await nextRender();
    if (current !== request) return;
    opener()!.focus();
    asked.set(true);
    opened.set(true);
  }

  watch(() => route.fullPath, cancel, { flush: 'sync' });
  onDestroy(cancel);

  return { opened, asked, loading, opener, ask };
}
