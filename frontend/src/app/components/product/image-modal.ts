import { Component, computed, input, model, signal, viewChild } from '@angular/core';
import { useMouseInElement } from '@core/browser';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCarousel } from '@ui/carousel/carousel';
import { defineShortcuts } from '@ui/core/shortcuts';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { cx } from '@ui/core/tv';
import { UiModal } from '@ui/modal/modal';
import type { ProductImage as ProductImageType } from '@shared/openapi/types.gen';
import { useProductImageAlt } from '@app/composables/use-product-image-alt';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductImage } from './image';
import { MESSAGES } from './image-modal.i18n';

// The square the photograph fills: the screen's width on a phone, and
// never taller than what the bars above and below leave of its height.
const FRAME = `
  w-[min(100vw,calc(100dvh_-_11rem),42.5rem)]
  lg:w-[min(calc(100vw_-_10rem),calc(100dvh_-_11rem),42.5rem)]
`;

const ARROW = 'bg-transparent text-white ring-white/20 hover:bg-white/10 disabled:opacity-30';

/**
 * The full-screen photo viewer the gallery's zoom opens.
 *
 * Dark in both colour modes, as a photo viewer is: the position and the
 * close button along the top, the photograph as large as the screen
 * allows with the arrows beside it, and the thumbnails along the bottom.
 * A click (or tap) on the photograph magnifies it 2.5x around the
 * pointer and the pointer then pans it; a second click lets go. While it
 * is magnified the carousel stops taking drags, so panning does not
 * swipe to the next photograph.
 *
 * The photograph shown is the gallery's own (`index`): the viewer
 * opens on it, and the gallery is on whichever one the viewer closes on.
 */
@Component({
  selector: 'app-product-image-modal',
  imports: [ProductImage, UiButton, UiCarousel, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './image-modal.html',
})
export class ProductImageModal {
  readonly images = input.required<ProductImageType[]>();
  readonly productName = input.required<string>();
  readonly modelValue = model.required<boolean>();
  readonly index = model.required<number>();

  protected readonly cx = cx;
  protected readonly styleText = styleText;
  protected readonly FRAME = FRAME;
  protected readonly ARROW = ARROW;

  private readonly carousel = viewChild<UiCarousel>('carouselRef');

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Product/ImageModal', MESSAGES);
    const altOf = useProductImageAlt(
      () => this.images(),
      () => this.productName(),
    );
    /** Where the carousel opens. Embla reads it once; bound to `active`, every move would re-initialise it. */
    const startIndex = this.index();
    const zoomed = signal(false);
    // The active photograph fills the carousel's viewport, so the pointer's
    // place in the viewport is its place in the photograph.
    const viewport = computed(() => this.carousel()?.emblaRef());
    const { elementX, elementY, elementWidth, elementHeight } = useMouseInElement(viewport);
    const zoomOrigin = computed(() => {
      if (!elementWidth() || !elementHeight()) return 'center';
      const x = Math.min(100, Math.max(0, (elementX() / elementWidth()) * 100));
      const y = Math.min(100, Math.max(0, (elementY() / elementHeight()) * 100));
      return `${x}% ${y}%`;
    });
    const hasMany = computed(() => this.images().length > 1);
    // `active` is the one place the photograph shown is decided: the arrows,
    // the keys and the thumbnails set it, a swipe sets it through `select`,
    // and the carousel follows it.
    const go = (index: number) => {
      if (index < 0 || index >= this.images().length) return;
      this.index.set(index);
    };
    const onSelect = (index: number) => {
      this.index.set(index);
    };
    watch(this.index, (index) => {
      zoomed.set(false);
      const embla = this.carousel()?.emblaApi();
      if (embla && embla.selectedScrollSnap() !== index) embla.scrollTo(index);
    });
    defineShortcuts({
      arrowleft: { usingInput: false, handler: () => go(this.index() - 1) },
      arrowright: { usingInput: false, handler: () => go(this.index() + 1) },
      home: { usingInput: false, handler: () => go(0) },
      end: { usingInput: false, handler: () => go(this.images().length - 1) },
    });
    return { t, altOf, startIndex, zoomed, zoomOrigin, hasMany, go, onSelect };
  });
}
