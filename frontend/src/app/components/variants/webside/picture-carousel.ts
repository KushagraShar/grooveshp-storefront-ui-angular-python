import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { joinURL } from 'ufo';
import { setup } from '@core/lifecycle';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiImage } from '@ui/image/image';
import { LinkTo } from '@ui/link/link-to';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useCarouselAutoplay } from '@app/composables/use-carousel-autoplay';
import { useDevice } from '@app/composables/use-device';
import { useImageElement } from '@app/composables/use-image-element';
import { useLinkTo } from '@app/composables/use-link-to';
import { useMediaStreamBaseUrl } from '@app/composables/use-media-stream-image';
import { useLeadsPage } from '@app/composables/use-page-section-placement';
import { usePromotionTracking } from '@app/composables/use-promotion-tracking';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { imagePartAlt, imagePartShown } from '@app/utils/builder-image';
import type { HeroSlidesInput } from '@app/utils/hero-slides';
import { MESSAGES } from './picture-carousel.i18n';

/** Each shape's crop, on a desk and on a phone. */
const CROPS = {
  wide: { desk: [1194, 418], phone: [510, 638] },
  banner: { desk: [1194, 597], phone: [510, 287] },
  square: { desk: [1194, 1194], phone: [510, 510] },
} as const;

@Component({
  selector: 'app-webside-picture-carousel',
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiCarousel, UiImage, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './picture-carousel.html',
})
export class WebsidePictureCarousel {
  /** The operator's section title: names the promotion where a slide has no words. */
  readonly title = input<HeroSlidesInput['title']>();

  readonly slides = input.required<HeroSlidesInput['slides']>();

  /** 0 = no autoplay. */
  readonly autoplayMs = input<HeroSlidesInput['autoplayMs']>();

  /** The photograph's shape; a phone gets the taller crop of each. */
  readonly aspect = input<HeroSlidesInput['aspect'], HeroSlidesInput['aspect'] | undefined>('wide', {
    transform: orDefault<HeroSlidesInput['aspect']>('wide'),
  });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { isMobileOrTablet } = useDevice();
    const leadsPage = useLeadsPage();
    const { t } = useStoreI18n('components/variants/webside/PictureCarousel', MESSAGES);
    const linkTo = useLinkTo();
    const imageElement = useImageElement();
    const mark = useBuilderMark();
    const config = useRuntimeConfig();
    const tenantStore = useTenantStore();
    const appTitle = computed(() => tenantStore.storeName() || (config.public.appTitle as string));
    const mediaStreamBaseUrl = useMediaStreamBaseUrl();
    /**
     * The slides that have a picture to draw: a gone one would hide those after it
     * and keep its link. Every picture is a library image
     * (`media/<schema>/uploads/...`), absolutized against the store's own origin
     * (`useMediaStreamBaseUrl`) so the preload names the URL the image uses.
     */
    const items = computed(() =>
      this.slides().flatMap((slide) => {
        const picture = imageElement(slide.image);
        const shown = imagePartShown(picture, isMobileOrTablet());
        return shown?.path
          ? [
              {
                nodeId: slide.nodeId,
                mark: picture?.mark,
                src: joinURL(mediaStreamBaseUrl(), shown.path),
                // A picture without a description is named by the store, a decorative one by nothing.
                alt: imagePartAlt(picture, shown, appTitle()),
                creative: imagePartAlt(picture, shown, ''),
                link: slide.primaryButton?.to ? linkTo(slide.primaryButton.to) : undefined,
              },
            ]
          : [];
      }),
    );
    const crop = computed(() => CROPS[this.aspect()!][isMobileOrTablet() ? 'phone' : 'desk']);
    const autoplay = useCarouselAutoplay(() => this.autoplayMs());
    const promotion = usePromotionTracking(() => this.title());
    return { leadsPage, t, items, crop, autoplay, mark, promotion };
  });
}
