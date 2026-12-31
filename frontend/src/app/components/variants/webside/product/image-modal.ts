import { Component, computed, input, model, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useElementBounding, useMouseInElement } from '@core/browser';
import { nextRender, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCarousel } from '@ui/carousel/carousel';
import { defineShortcuts } from '@ui/core/shortcuts';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiKbd } from '@ui/kbd/kbd';
import { UiModal } from '@ui/modal/modal';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { PRODUCT_IMAGE_QUALITY } from '@shared/constants/index';
import type { ProductImage } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useDevice } from '@app/composables/use-device';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useProductImageAlt } from '@app/composables/use-product-image-alt';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideProductImage } from './image';
import { MESSAGES } from './image-modal.i18n';

const magnifierSize = 360;

const zoomLevel = 2.5;

@Component({
  selector: 'app-webside-product-image-modal',
  imports: [
    ImgWithFallback,
    UiBadge,
    UiButton,
    UiCarousel,
    UiIcon,
    UiKbd,
    UiModal,
    UiSlot,
    UiTooltip,
    WebsideProductImage,
  ],
  host: { 'data-host': '' },
  styleUrl: './image-modal.css',
  templateUrl: './image-modal.html',
})
export class WebsideProductImageModal {
  readonly images = input.required<ProductImage[]>();

  /** The name the page shows, which each photograph's alt text falls back to. */
  readonly productName = input.required<string>();

  readonly modelValue = model.required<boolean>();

  /** The photograph shown is the gallery's own: the viewer opens on it, and the gallery is on whichever one the viewer closes on. */
  readonly index = model.required<number>();

  protected readonly cx = cx;

  private readonly carousel = viewChild<UiCarousel>('carouselRef');
  private readonly imageContainerRefRef = viewChild<ElementRef<HTMLElement>>('imageContainerRefRef');
  private readonly imageContainerRef = computed(() => this.imageContainerRefRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Product/ImageModal', MESSAGES);
    const img = useMediaStreamImage();
    const altOf = useProductImageAlt(
      () => this.images(),
      () => this.productName(),
    );
    /** Where the carousel opens. Embla reads it once; bound to `activeIndex`, every move would re-initialise it. */
    const startIndex = this.index();
    const showMagnifier = signal(false);
    const { isMobileOrTablet } = useDevice();
    const getImage = (mainImagePath: string) => {
      return img(
        mainImagePath,
        {
          width: 1920,
          height: 1920,
          fit: 'cover',
          quality: PRODUCT_IMAGE_QUALITY,
          format: 'png',
        },
        {
          provider: 'mediaStream',
        },
      );
    };
    const { elementX, elementY, isOutside } = useMouseInElement(this.imageContainerRef);
    const { width: containerWidth, height: containerHeight } = useElementBounding(this.imageContainerRef);
    const magnifierStyle = computed(() => {
      if (!showMagnifier() || isOutside() || isMobileOrTablet()) {
        return { display: 'none' };
      }

      const left = elementX() - magnifierSize / 2;
      const top = elementY() - magnifierSize / 2;

      const bgX = (elementX() / containerWidth()) * 100;
      const bgY = (elementY() / containerHeight()) * 100;

      return {
        left: `${left}px`,
        top: `${top}px`,
        width: `${magnifierSize}px`,
        height: `${magnifierSize}px`,
        backgroundPosition: `${bgX}% ${bgY}%`,
        backgroundSize: `${containerWidth() * zoomLevel}px ${containerHeight() * zoomLevel}px`,
      };
    });
    watch(this.index, (newIndex) => {
      showMagnifier.set(false);

      nextRender(() => {
        this.carousel()?.emblaApi()?.scrollTo(newIndex);
      });
    });
    const onClickPrev = () => {
      if (this.index() > 0) {
        this.index.update((n) => n - 1);
      }
    };
    const onClickNext = () => {
      if (this.index() < this.images().length - 1) {
        this.index.update((n) => n + 1);
      }
    };
    const onSelect = (index: number) => {
      this.index.set(index);
    };
    const selectImage = (index: number) => {
      this.index.set(index);
    };
    function onImageClick() {
      if (!isMobileOrTablet()) {
        showMagnifier.set(!showMagnifier());
      }
    }
    const closeModal = () => {
      this.modelValue.set(false);
    };
    const hasMultipleImages = computed(() => this.images().length > 1);
    const currentImagePosition = computed(() => `${this.index() + 1}/${this.images().length}`);
    defineShortcuts({
      arrowleft: {
        usingInput: false,
        handler: () => {
          if (this.modelValue() && this.index() > 0) {
            this.index.update((n) => n - 1);
          }
        },
      },
      arrowright: {
        usingInput: false,
        handler: () => {
          if (this.modelValue() && this.index() < this.images().length - 1) {
            this.index.update((n) => n + 1);
          }
        },
      },
      home: {
        usingInput: false,
        handler: () => {
          if (this.modelValue()) {
            this.index.set(0);
          }
        },
      },
      end: {
        usingInput: false,
        handler: () => {
          if (this.modelValue()) {
            this.index.set(this.images().length - 1);
          }
        },
      },
    });
    watch(this.modelValue, (isOpen) => {
      if (!isOpen) {
        showMagnifier.set(false);
      }
    });
    return {
      t,
      altOf,
      startIndex,
      showMagnifier,
      isMobileOrTablet,
      getImage,
      magnifierStyle,
      onClickPrev,
      onClickNext,
      onSelect,
      selectImage,
      onImageClick,
      closeModal,
      hasMultipleImages,
      currentImagePosition,
    };
  });
}
