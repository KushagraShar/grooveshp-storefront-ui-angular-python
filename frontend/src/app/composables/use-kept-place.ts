import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { useEventListener } from '@core/browser';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { useBuilderSurface } from './use-builder-canvas';

/**
 * The place of something the browser draws below a page once the page is there,
 * kept from the server's HTML on, so that nothing a visitor sees moves when it
 * comes: `attrs` for the box around it, `fill` for when it is drawn.
 *
 * The box is a window high, so what follows it (the footer) starts below the
 * fold. Once filled it is as high as what it holds, and at least what of it was
 * in the window, so that what follows does not come up into it; and a visitor
 * already scrolled to where the box ends keeps it as it is until its end is out
 * of their sight. What was in the window is that page's: where the box stays
 * from one page to the next (the account's), the next one measures its own.
 *
 * The editor's preview keeps none: what it draws changes with every edit.
 */
export function useKeptPlace(box: Signal<HTMLElement | null | undefined>) {
  const kept = signal(useBuilderSurface() !== 'canvas');
  const minHeight = signal<string | undefined>(undefined);
  let filled = false;

  function letGo(): void {
    if (!kept() || !filled || !box()) return;
    const { top, height } = box()!.getBoundingClientRect();
    /** How much of the window is below the top of the box. */
    const room = window.innerHeight - top;
    if (room > height) return;
    kept.set(false);
    if (room > 0) minHeight.set(`${room}px`);
  }
  useEventListener('scroll', letGo, { passive: true });
  const route = useRoute();
  watch(
    () => route.path,
    () => {
      minHeight.set(undefined);
      letGo();
    },
    { flush: 'post' },
  );

  return {
    attrs: computed(() => ({
      class: kept() ? 'h-lvh overflow-clip' : undefined,
      style: minHeight() ? { minHeight: minHeight()! } : undefined,
    })),
    fill: () => {
      filled = true;
      letGo();
    },
  };
}
