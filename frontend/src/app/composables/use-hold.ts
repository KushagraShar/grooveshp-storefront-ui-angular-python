import { computed } from '@angular/core';
import { useState } from '@core/app-context';
import { isServer } from '@core/platform';
import { watch } from '@core/reactivity';

/**
 * What parts of a page ask of it for as long as they need it, by the name of
 * what is held (`useRecordingHold`, `usePageHold`): whoever would break it asks
 * `held`, and knows nothing of who holds.
 */
export function useHold(name: string) {
  /** How many parts ask for it now: the next page's may begin before the last one's ends. */
  const holds = useState(`${name}-holds`, () => 0);
  const held = computed(() => holds() > 0);

  /** Holds while `active` is true, until the scope it is called in ends. At once: before the part is drawn. */
  function holdWhile(active: () => boolean) {
    if (isServer) return;
    watch(
      active,
      (on, _, onCleanup) => {
        if (!on) return;
        holds.update((n) => n + 1);
        onCleanup(() => {
          holds.update((n) => n - 1);
        });
      },
      { immediate: true, flush: 'sync' },
    );
  }

  return { held, holdWhile };
}
