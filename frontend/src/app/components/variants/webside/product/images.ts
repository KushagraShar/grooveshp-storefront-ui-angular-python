import { Component, computed, input, signal, viewChild } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { Product } from '@shared/openapi/types.gen';
import { useDevice } from '@app/composables/use-device';
import { useProductImageAlt } from '@app/composables/use-product-image-alt';
import { useProductImages } from '@app/composables/use-product-images';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideProductImage } from './image';
import { WebsideProductImageModal } from './image-modal';
import { MESSAGES } from './images.i18n';

@Component({
  selector: 'app-webside-product-images',
  imports: [
    UiAttrs,
    UiBadge,
    UiButton,
    UiCard,
    UiCarousel,
    UiIcon,
    UiSlot,
    UiTooltip,
    WebsideProductImage,
    WebsideProductImageModal,
  ],
  host: { 'data-host': '' },
  styleUrl: './images.css',
  templateUrl: './images.html',
})
export class WebsideProductImages {
  readonly product = input.required<Product>();

  /** The name the page shows, which each photograph's alt text falls back to. */
  readonly productName = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly carousel = viewChild<UiCarousel>('carouselRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Product/Images', MESSAGES);
    const { isMobile } = useDevice();
    /** The shown photograph's place in the gallery, which the zoom viewer reads and moves. */
    const selectedIndex = signal(0);
    const isModalOpen = signal(false);
    // The zoom viewer moves `selectedIndex` too: the mobile carousel follows
    // it, jumping rather than sliding, since it is under the viewer while it moves.
    watch(selectedIndex, (index) => {
      const embla = this.carousel()?.emblaApi();
      if (embla && embla.selectedScrollSnap() !== index) embla.scrollTo(index, true);
    });
    const { data: images } = await useProductImages(this.product().id);
    /** The main photograph first, the rest in the order the store set. */
    const slides = computed(() => {
      const all = images() ?? [];
      const main = all.find((image) => image.isMain);
      return main ? [main, ...all.filter((image) => image !== main)] : all;
    });
    const altOf = scope(() => useProductImageAlt(slides, () => this.productName()));
    const selectedImage = computed(() => slides()[selectedIndex()]);
    const selectImage = (index: number) => {
      if (index < 0 || index >= slides().length) return;
      selectedIndex.set(index);
      this.carousel()?.emblaApi()?.scrollTo(index);
    };
    function openModal(index?: number) {
      if (slides().length > 0) {
        if (index !== undefined) selectImage(index);
        isModalOpen.set(true);
      }
    }
    const hasMultipleImages = computed(() => slides().length > 1);
    return {
      t,
      isMobile,
      selectedIndex,
      isModalOpen,
      slides,
      altOf,
      selectedImage,
      selectImage,
      openModal,
      hasMultipleImages,
    };
  });
}
