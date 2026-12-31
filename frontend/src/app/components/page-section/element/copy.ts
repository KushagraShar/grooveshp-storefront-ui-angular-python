import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useMutationObserver } from '@core/browser';
import { ContextNode } from '@core/context';
import { onMounted } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { provideBuilderCopy } from '@app/composables/use-builder-mark';

/**
 * A copy of what a moving row holds, there to fill it: for the eye alone.
 * A screen reader and the keyboard meet the first only, but a press on a copy
 * works, since the visitor cannot tell it from the first.
 */
@Component({
  selector: 'app-page-section-element-copy',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './copy.html',
})
export class PageSectionElementCopy {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly boxRef = viewChild<ElementRef<HTMLElement>>('boxRef');
  private readonly box = computed(() => this.boxRef()?.nativeElement);
  protected readonly started = signal(false);

  private readonly passOver = () =>
    this.box()
      ?.querySelectorAll<HTMLElement>('a[href], button, input, [tabindex]')
      .forEach((node) => {
        node.tabIndex = -1;
      });

  constructor() {
    provideBuilderCopy();
    onMounted(() => {
      this.passOver();
      this.started.set(true);
    });
    useMutationObserver(this.box, this.passOver, { childList: true, subtree: true });
  }
}
