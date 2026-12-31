import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChildren, ElementRef, input, signal, viewChild } from '@angular/core';
import { unrefElement, useTimeoutFn, whenever } from '@core/browser';
import { nextRender, onMounted, useMounted } from '@core/lifecycle';
import { UiSuspense } from '@core/suspense';
import { slotMap, UiSlot } from '@ui/core/slot';
import { PRIVATE_SECTIONS_TOGETHER_MS } from '@shared/constants/builder';
import { useKeptPlace } from '@app/composables/use-kept-place';

/**
 * The place of the store's sections below the working part of a page that is
 * somebody's own (the cart, the checkout, the account), which the default slot
 * (a template) draws and which cannot hold that part up or take it away:
 *
 * - the browser draws them, after the page is there, all together and in a
 *   place the server kept for them (`useKeptPlace`), so nothing moves when they
 *   come;
 * - one that throws takes only itself away (`PageSectionBoundary`), and one
 *   that has not finished in `PRIVATE_SECTIONS_TOGETHER_MS` keeps the others
 *   waiting no longer: from then on each is drawn as it comes. A page the
 *   browser has yet to draw is `awaited`, and they come after it.
 */
@Component({
  selector: 'app-storefront-sections-below',
  imports: [NgTemplateOutlet, UiSuspense],
  host: { 'data-host': '' },
  templateUrl: './sections-below.html',
})
export class StorefrontSectionsBelow {
  readonly awaited = input(false, { transform: booleanAttribute });

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs);

  protected readonly mounted = useMounted();
  private readonly placeRef = viewChild<ElementRef<HTMLElement>>('placeRef');
  protected readonly keptPlace = useKeptPlace(computed(() => unrefElement(this.placeRef)));
  protected readonly apart = signal(false);

  private readonly timeoutFn = useTimeoutFn(
    () => {
      this.apart.set(true);
    },
    PRIVATE_SECTIONS_TOGETHER_MS,
    { immediate: false },
  );

  constructor() {
    onMounted(() => {
      whenever(
        () => !this.awaited(),
        () => this.timeoutFn.start(),
        { immediate: true },
      );
    });
    whenever(this.apart, async () => {
      await nextRender();
      this.keptPlace.fill();
    });
  }

  protected onTogether(): void {
    this.timeoutFn.stop();
    this.keptPlace.fill();
  }
}
