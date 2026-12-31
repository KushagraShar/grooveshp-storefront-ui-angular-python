import { Component, computed, input, signal } from '@angular/core';
import { onDestroy, onMounted } from '@core/lifecycle';
import { UiAccordion } from '@ui/accordion/accordion';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';

interface TocLink {
  id: string;
  text: string;
}

@Component({
  selector: 'app-webside-legal-toc',
  imports: [UiAccordion, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './legal-toc.html',
})
export class WebsideLegalToc {
  readonly title = input.required<string>();
  readonly links = input.required<TocLink[]>();

  protected readonly cx = cx;

  protected readonly accordionItems = computed(() => [
    {
      value: 'toc',
      label: this.title(),
      icon: 'i-heroicons-list-bullet',
    },
  ]);

  protected readonly activeId = signal<string | null>(null);

  constructor() {
    onMounted(() => {
      const sections = this.links()
        .map((l) => document.getElementById(l.id))
        .filter((el): el is HTMLElement => el !== null);
      if (!sections.length) return;

      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => (b.intersectionRatio || 0) - (a.intersectionRatio || 0))[0];
          if (visible) this.activeId.set(visible.target.id);
        },
        { rootMargin: '-20% 0px -60% 0px', threshold: [0, 0.5, 1] },
      );

      for (const el of sections) observer.observe(el);
      onDestroy(() => observer.disconnect());
    });
  }
}
