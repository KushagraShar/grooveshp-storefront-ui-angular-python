import { afterRenderEffect, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { listen } from '../core/overlay/dom';

const SIZE = '24px';

/** The mask that fades a scrolled element out at an end that has more behind it. */
export function useScrollShadow(element: Signal<HTMLElement | undefined>): Signal<string | null> {
  const mask = signal<string | null>(null);
  afterRenderEffect((onCleanup) => {
    const box = element();
    if (!box) return;
    const measure = () => {
      const above = box.scrollTop > 0;
      const below = box.scrollTop + box.clientHeight < box.scrollHeight - 1;
      const start = above ? `transparent, #000 ${SIZE}` : '#000';
      const end = below ? `#000 calc(100% - ${SIZE}), transparent` : '#000';
      mask.set(above || below ? `linear-gradient(180deg, ${start}, ${end})` : null);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    const stop = listen(box, 'scroll', measure, { passive: true });
    onCleanup(() => {
      observer.disconnect();
      stop();
    });
  });
  return mask;
}
