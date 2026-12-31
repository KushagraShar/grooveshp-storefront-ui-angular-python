import { Component, computed, input, signal, viewChild } from '@angular/core';
import { countTo } from '@core/collections';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { ProductCard, ResolvedAsset } from '@shared/openapi/types.gen';
import type { ResolvedRef } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ProductPriorPrice } from '@app/components/product/prior-price';
import { useB2BPricing } from '@app/composables/use-b2b-pricing';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElement } from '@app/composables/use-button-element';
import { useCarouselAutoplay } from '@app/composables/use-carousel-autoplay';
import { useDevice } from '@app/composables/use-device';
import { useImageElement } from '@app/composables/use-image-element';
import type { ImageElement } from '@app/composables/use-image-element';
import { useLinkTo } from '@app/composables/use-link-to';
import { useHeroHeading, useLeadsPage } from '@app/composables/use-page-section-placement';
import { usePriceFormat } from '@app/composables/use-price-format';
import { usePromotionTracking } from '@app/composables/use-promotion-tracking';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { useTenantStore } from '@app/stores/tenant';
import { imagePartAlt, imagePartShown } from '@app/utils/builder-image';
import { heroSlideHasCopy } from '@app/utils/hero-slides';
import type { HeroSlidesInput } from '@app/utils/hero-slides';
import { extractTranslated } from '@app/utils/translate';
import { PageSectionButton } from './button';
import { MESSAGES } from './hero-carousel.i18n';

/**
 * The hero carousel's slides (`PageSection/HeroSlides`) as one card.
 *
 * One ink card inside the store's measure: on a desk the copy takes the
 * left five twelfths and the photograph the rest; on a phone the
 * photograph sits on top and the copy under it, so the copy is never
 * squeezed into the artwork's box. The copy is set in the inverted
 * surface's own text tokens, so it is readable by construction on every
 * artwork and in both colour schemes.
 *
 * The FIRST slide's heading is the page's h1 (`heroCarouselHeading` in
 * `shared/page-sections.ts` is the same rule, read by the page so it
 * stands its own h1 down), or an h2 where the page has its h1 elsewhere
 * (`useHeroHeading`); the later slides' are h2s.
 *
 * The carousel follows the ten requirements Baymard's testing puts on
 * a homepage carousel (baymard.com/blog/homepage-carousel): the first
 * slide is the operator's; every slide carries its own link; the
 * controls are always visible on a desk — a chip per slide, named after
 * it, and a previous/next pair — and the badge says "1 / 3"; autoplay
 * runs only where a pointer can pause it (`hover: hover`), pauses on
 * hover and stops for good once the visitor touches a control; a phone
 * never autorotates, swipes, and reads its own crop (`mobileImage`).
 *
 * A slide without words draws its photograph alone at the chosen `aspect`, all of
 * it the link its primary button names.
 *
 * A slide that names a `product` carries a chip on its photograph —
 * the product's picture, name and price, linking to it — as the design
 * draws the home hero. The product arrives read (a data setting the page
 * route resolved, all the slides' in one request); a product that cannot
 * be read leaves that slide without a chip.
 *
 * This is the page's LCP, so the FIRST slide's artwork loads eagerly at
 * high priority and the rest do not.
 */
interface CarouselItem {
  nodeId?: string;
  picture?: ImageElement;
  shown?: ResolvedAsset;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  primary?: ButtonElement;
  secondary?: ButtonElement;
  hasCopy: boolean;
  /** The link covering the photograph of a slide with no copy: its primary button's. */
  pictureLink?: string;
  product?: ResolvedRef<ProductCard>;
}

/**
 * The photograph's box on a phone, and the crop requested to fill it —
 * one table so the two cannot drift. An artwork-only slide keeps its
 * shape on a desk too (`desk`); an editorial slide's photograph fills
 * the card's right seven twelfths instead, whatever its height, so it
 * asks for that column's shape (`EDITORIAL_DESK_CROP`). The pixel sizes
 * are the crop's SHAPE at its largest 1x width: `sizes` below makes
 * `NuxtImg` emit a width-based `srcset` from them, so a 3x phone gets a
 * sharp image and a desktop does not download pixels it never paints.
 * Classes stay literal strings so Tailwind sees them.
 */
const ASPECTS = {
  wide: { class: 'aspect-[6/5]', desk: 'lg:aspect-[16/10]', phone: [768, 640], deskCrop: [1216, 760] },
  banner: { class: 'aspect-video', desk: 'lg:aspect-[2/1]', phone: [768, 432], deskCrop: [1216, 608] },
  square: { class: 'aspect-square', desk: 'lg:aspect-square', phone: [768, 768], deskCrop: [1216, 1216] },
} as const satisfies Record<
  NonNullable<HeroSlidesInput['aspect']>,
  {
    class: string;
    desk: string;
    phone: readonly [number, number];
    deskCrop: readonly [number, number];
  }
>;

/** The copy-beside-photograph column at the card's full 600px height. */
const EDITORIAL_DESK_CROP = [720, 600] as const;

/**
 * The buttons are a size down below `lg`, and the main one drops its arrow
 * there, as the design draws them. A viewport choice made in CSS, not a
 * device-class one: the server picks the device class from the user agent
 * and the browser then measures the viewport, so a desktop agent in a
 * phone-wide window (an iPad's Safari asks as a Mac) was sent the desk's
 * buttons, which wrap to two rows there, and the swap to the phone's after
 * load shortened the copy panel by 70px and moved everything under the hero
 * up. One markup for both, `md` with `lg`'s padding and
 * gap from `lg` up.
 */
const CTA_UI = {
  base: `
    lg:gap-2 lg:px-3 lg:py-2
  `,
  trailingIcon: 'max-lg:hidden',
};

const carouselUi = {
  // The card. `overflow-hidden` clips each slide to the radius, and
  // without it the document takes the widest slide. The theme spaces
  // slides with a negative start margin on the container and a start
  // padding on each item; a card-wide slide wants neither. Items
  // stretch, and each slide fills its item (`h-full`), so every slide
  // is the height of the tallest and the controls stay where they are
  // as the slides change.
  root: 'w-full overflow-hidden rounded-[1.625rem] bg-inverted text-inverted lg:rounded-[2rem]',
  container: 'ms-0 items-stretch',
  item: 'basis-full ps-0',
};

/**
 * The chips and the arrows sit on the inverted surface, so they are
 * drawn in its tokens: the current chip is the page surface on it (a
 * white pill on ink), the rest are an outline in the surface's text
 * colour. Both hold in dark mode, where the surface is light.
 */
const ON_CARD_OUTLINE = `
  bg-transparent text-inverted ring-(--ui-text-inverted)/25
  hover:bg-(--ui-text-inverted)/10 hover:ring-(--ui-text-inverted)/40
  active:bg-(--ui-text-inverted)/10
`;

const ON_CARD_CURRENT = 'bg-default text-highlighted hover:bg-default active:bg-default';

@Component({
  selector: 'app-page-section-hero-carousel',
  imports: [
    ImgWithFallback,
    LinkTo,
    PageSectionButton,
    ProductPricePerUnit,
    ProductPriorPrice,
    UiAttrs,
    UiBadge,
    UiButton,
    UiCarousel,
    UiContainer,
    UiDynamic,
    UiPrimitive,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './hero-carousel.html',
})
export class PageSectionHeroCarousel {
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
  protected readonly imagePartAlt = imagePartAlt;
  protected readonly ImgWithFallback = ImgWithFallback;
  protected readonly countTo = countTo;
  protected readonly CTA_UI = CTA_UI;
  protected readonly carouselUi = carouselUi;
  protected readonly ON_CARD_OUTLINE = ON_CARD_OUTLINE;
  protected readonly ON_CARD_CURRENT = ON_CARD_CURRENT;

  private readonly carousel = viewChild<UiCarousel>('carouselRef');

  protected readonly vm = setup(() => {
    const { isMobileOrTablet } = useDevice();
    const leadsPage = useLeadsPage();
    const { t, locale } = useStoreI18n('components/PageSection/HeroCarousel', MESSAGES);
    const localePath = useLocalePath();
    const linkTo = useLinkTo();
    const { productUrl } = useUrls();
    const { formatPrice } = usePriceFormat();
    const mark = useBuilderMark();
    const imageElement = useImageElement();
    const buttonElement = useButtonElement();
    const config = useRuntimeConfig();
    const tenantStore = useTenantStore();
    const appTitle = computed(() => tenantStore.storeName() || (config.public.appTitle as string));
    /** A slide keeps its editorial copy without artwork; one with neither has nothing to show. */
    const items = computed<CarouselItem[]>(() =>
      this.slides()
        .map((slide): CarouselItem => {
          const picture = imageElement(slide.image);
          return {
            nodeId: slide.nodeId,
            picture,
            shown: imagePartShown(picture, isMobileOrTablet()),
            eyebrow: slide.eyebrow,
            heading: slide.heading,
            subheading: slide.subheading,
            primary: buttonElement(slide.primaryButton, { color: 'neutral', variant: 'solid', size: 'md' }),
            secondary: buttonElement(slide.secondaryButton, { color: 'neutral', variant: 'outline', size: 'md' }),
            hasCopy: heroSlideHasCopy(slide),
            pictureLink: slide.primaryButton?.to,
            product: slide.product,
          };
        })
        .filter((item) => Boolean(item.shown?.path) || item.hasCopy),
    );
    const several = computed(() => items().length > 1);
    /** Each slide's product, or `undefined` where it names no readable one. */
    const products = computed(() =>
      items().map((slide) => (slide.product?.status === 'ok' ? slide.product.value : undefined)),
    );
    // The page's HTML is anonymous: a wholesale price swaps in after hydration.
    const { register: registerB2BPrice, pricingOf } = useB2BPricing();
    watch(
      products,
      (named) => {
        registerB2BPrice(named.flatMap((product) => product?.id ?? []));
      },
      { immediate: true },
    );
    /** Each slide's chip, or `undefined` where it has no product. */
    const chips = computed(() =>
      products().map((product) => {
        if (!product) return undefined;
        const { price, wasPrice, announcement, perUnit } = pricingOf(product.id, product);
        return {
          to: localePath({ path: productUrl(product.id, product.slug) }),
          image: product.mainImagePath,
          name: extractTranslated(product, 'name', locale()) ?? '',
          price: formatPrice(price),
          wasPrice,
          announcement,
          perUnit,
        };
      }),
    );
    const artwork = (item: CarouselItem) => item.shown?.path;
    /** The description of the image drawn, else the desk image's, else the slide's heading, else the store's name. */
    const altOf = (item: CarouselItem) => imagePartAlt(item.picture, item.shown, item.heading || appTitle());
    /** Whether any slide carries copy — the card then has a copy column. */
    const editorial = computed(() => items().some((item) => item.hasCopy));
    const aspect = computed(() => ASPECTS[this.aspect()!]);
    /**
     * The crop is a device-class choice for the same reason the artwork is:
     * a phone and a desk frame the photograph differently, a choice
     * `srcset` cannot express. The WIDTH within that crop is the browser's,
     * through `sizes`.
     */
    const crop = (item: CarouselItem) => {
      if (isMobileOrTablet()) return aspect().phone;
      return item.hasCopy ? EDITORIAL_DESK_CROP : aspect().deskCrop;
    };
    /**
     * How wide the photograph renders: the card's width on a phone, and
     * from `lg` the 7/12 column beside the copy — capped at the container's
     * measure, which the card reaches at 1312px.
     */
    const imageSizes = (item: CarouselItem) => (item.hasCopy ? 'xs:100vw lg:56vw xl:710px' : 'xs:100vw xl:1216px');
    // A control stops it for good (`go`): the controls sit outside the slides Embla watches.
    const autoplay = useCarouselAutoplay(() => this.autoplayMs());
    const selected = signal(0);
    const onSelect = (index: number) => {
      selected.set(index);
    };
    /** Moves to a slide on the visitor's word, and stops the clock for good. */
    const go = (move: 'prev' | 'next' | number) => {
      const embla = this.carousel()?.emblaApi();
      if (!embla) return;
      embla.plugins().autoplay?.stop();
      if (move === 'prev') embla.scrollPrev();
      else if (move === 'next') embla.scrollNext();
      else embla.scrollTo(move);
    };
    /** What a slide's chip says: its eyebrow, or its place in the run. */
    const chipLabel = (slide: CarouselItem, index: number) => slide.eyebrow || String(index + 1);
    const firstHeading = useHeroHeading();
    const headingTag = (index: number) => (index === 0 ? firstHeading() : 'h2');
    /** A chip that is not the current slide reads a step quieter than a button. */
    const ON_CARD_CHIP = `${ON_CARD_OUTLINE} text-inverted/80`;
    const promotion = usePromotionTracking(() => this.title());
    return {
      leadsPage,
      t,
      linkTo,
      formatPrice,
      mark,
      items,
      several,
      chips,
      artwork,
      altOf,
      editorial,
      aspect,
      crop,
      imageSizes,
      autoplay,
      selected,
      onSelect,
      go,
      chipLabel,
      headingTag,
      ON_CARD_CHIP,
      promotion,
    };
  });
}
