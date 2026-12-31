import { signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';

/** The headings on screen, by id; and once the last of them has left it, that one, until another comes. */
export function useActiveHeadings(): { active: Signal<readonly string[]>; watch: (headings: readonly Element[]) => void } {
  const active = signal<readonly string[]>([]);
  const visible = new Set<string>();
  let observer: IntersectionObserver | undefined;

  onDestroy(() => observer?.disconnect());
  return {
    active: active.asReadonly(),
    watch(headings) {
      observer ??= new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) visible.add(target.id);
          else visible.delete(target.id);
        }
        if (visible.size) active.set([...visible]);
      });
      observer.disconnect();
      visible.clear();
      headings.forEach(heading => observer!.observe(heading));
    },
  };
}
