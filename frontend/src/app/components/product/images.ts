import { Component, computed, input, signal, viewChild } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiSlot } from '@ui/core/slot';
import type { ProductDetail } from '@shared/openapi/types.gen';
import { useProductImageAlt } from '@app/composables/use-product-image-alt';
import { useProductImages } from '@app/composables/use-product-images';
import { useShopperPrice } from '@app/composables/use-shopper-price';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductImage } from './image';
import { ProductImageModal } from './image-modal';
import { MESSAGES } from './images.i18n';

/**
 * The product page's gallery: one large photograph on the sunken tile
 * with the product's badges and a zoom button, and the photographs as a
 * row of thumbnails under it.
 *
 * One carousel at every width rather than two galleries switched by
 * device: on a phone it runs edge to edge and swipes, with dots for its
 * position; from `lg` the thumbnails take over and the dots go. The dots
 * only show where the shopper is (6px wide, they are no target): not
 * buttons, not focusable, hidden from assistive technology, which reads
 * the position as words in each photograph instead, as the hero carousel
 * does. Swiping, the zoom viewer and the thumbnails move between them. The
 * first photograph is the page's LCP element, so it alone loads eagerly
 * and is preloaded at the exact size the `<img>` asks for.
 */
@Component({
  selector: 'app-product-images',
  imports: [ProductImage, ProductImageModal, UiBadge, UiButton, UiCarousel, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './images.html',
})
export class ProductImages {
  readonly product = input.required<ProductDetail>();

  /** The name the page shows, which the zoom viewer is titled with. */
  readonly productName = input.required<string>();

  private readonly carousel = viewChild<UiCarousel>('carouselRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Product/Images', MESSAGES);
    // The badge says what the price beside the gallery says: no reduction is
    // announced beside a wholesale price.
    const { announcement } = useShopperPrice(
      () => this.product().id,
      () => this.product(),
    );
    const { data: images } = await useProductImages(this.product().id);
    /** The main photograph first, the rest in the order the store set. */
    const slides = computed(() => {
      const all = images() ?? [];
      const main = all.find((image) => image.isMain);
      return main ? [main, ...all.filter((image) => image !== main)] : all;
    });
    const altOf = scope(() => useProductImageAlt(slides, () => this.productName()));
    const selected = signal(0);
    const zoomOpen = signal(false);
    const show = (index: number) => {
      this.carousel()?.emblaApi()?.scrollTo(index);
    };
    // The zoom viewer moves `selected` too: the gallery follows it, jumping
    // rather than sliding, since it is under the viewer while it moves.
    scope(() =>
      watch(selected, (index) => {
        const embla = this.carousel()?.emblaApi();
        if (embla && embla.selectedScrollSnap() !== index) embla.scrollTo(index, true);
      }),
    );
    function openZoom() {
      if (slides().length) zoomOpen.set(true);
    }
    const discount = computed(() => announcement()?.percent ?? 0);
    const soldOut = computed(() => (this.product().stock ?? 0) <= 0);
    return { t, slides, altOf, selected, zoomOpen, show, openZoom, discount, soldOut };
  });
}
