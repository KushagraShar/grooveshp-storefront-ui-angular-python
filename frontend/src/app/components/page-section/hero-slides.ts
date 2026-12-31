import { Component, computed, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { useDesignPart } from '@app/composables/use-design-part';
import { heroSlidesArePictures } from '@app/utils/hero-slides';
import type { HeroSlide, HeroSlidesInput } from '@app/utils/hero-slides';
import { PageSectionHeroCarousel } from './hero-carousel';

/**
 * The top of a page, as more than one promise: slides, each with its picture,
 * words, buttons and destination.
 *
 * Slides with words (or a product) are the ink card of
 * `PageSection/HeroCarousel`, in every design. Slides that are pictures
 * alone, their words in the artwork, are drawn by the design's own carousel of
 * pictures (`picture_carousel`, `resolvePart`): the same card unless the design
 * has one, as webside does. Both are chunks of their own, so a page asks only for
 * the one it draws.
 */
@Component({
  selector: 'app-page-section-hero-slides',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './hero-slides.html',
})
export class PageSectionHeroSlides {
  readonly title = input<string>();
  readonly slides = input<HeroSlide[]>();

  /** 0 = no autoplay. */
  readonly autoplayMs = input<number>();

  readonly aspect = input<'wide' | 'banner' | 'square'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly heroSlidesArePictures = heroSlidesArePictures;
  protected readonly PageSectionHeroCarousel = PageSectionHeroCarousel;

  protected readonly pictures = useDesignPart('picture_carousel');

  protected readonly input = computed<HeroSlidesInput>(() => ({
    title: this.title(),
    slides: this.slides() ?? [],
    autoplayMs: this.autoplayMs(),
    aspect: this.aspect(),
  }));
}
