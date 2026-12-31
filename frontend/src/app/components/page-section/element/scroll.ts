import { afterEveryRender, booleanAttribute, Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useResizeObserver } from '@core/browser';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

/**
 * What is larger than its place scrolls in it: what is wider (a table), so the
 * page never does, or what is taller (`upright`, a window's inside). While
 * there is something to scroll to it takes the keyboard, and says what it is.
 */
@Component({
  selector: 'app-page-section-element-scroll',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './scroll.html',
})
export class PageSectionElementScroll {
  readonly label = input.required<string>();
  readonly upright = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly boxRef = viewChild<ElementRef<HTMLElement>>('boxRef');
  private readonly box = computed(() => this.boxRef()?.nativeElement);
  /** What it holds: the first that has a box of its own, drawn by whoever it was given to. */
  private readonly inside = signal<HTMLElement | null | undefined>(undefined);
  protected readonly scrolls = signal(false);

  private readonly measure = () => {
    const { scrollWidth = 0, clientWidth = 0, scrollHeight = 0, clientHeight = 0 } = this.box() ?? {};
    this.scrolls.set(this.upright() ? scrollHeight > clientHeight : scrollWidth > clientWidth);
  };

  constructor() {
    afterEveryRender(() => {
      this.inside.set(this.box()?.querySelector<HTMLElement>(':scope :not([data-host])'));
    });
    useResizeObserver([this.box, this.inside], this.measure);
  }
}
