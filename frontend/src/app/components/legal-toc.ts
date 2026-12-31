import { Component, input, signal } from '@angular/core';
import { onDestroy, onMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiDrawer } from '@ui/drawer/drawer';

/**
 * The "On this page" list of a legal document, as the board draws it:
 * a sticky card beside the text from `lg` up, and below that one button
 * that opens the same list in a bottom sheet.
 *
 * The links come from the document's own headings (`buildLegalToc`), so
 * every one has an anchor to jump to. A document with no headings gets
 * no list: rendering the title over nothing would be chrome advertising
 * nothing.
 */
interface TocLink {
  id: string;
  text: string;
}

@Component({
  selector: 'app-legal-toc',
  imports: [UiButton, UiDrawer, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './legal-toc.html',
})
export class LegalToc {
  readonly title = input.required<string>();
  readonly links = input.required<TocLink[]>();

  protected readonly isOpen = signal(false);
  protected readonly activeId = signal<string | null>(null);

  constructor() {
    onMounted(() => {
      const sections = this.links()
        .map((link) => document.getElementById(link.id))
        .filter((el): el is HTMLElement => el !== null);
      if (!sections.length) return;

      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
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
