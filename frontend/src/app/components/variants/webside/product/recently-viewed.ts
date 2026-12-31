import { booleanAttribute, Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { useApp } from '@core/app-context';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { useB2BPricing } from '@app/composables/use-b2b-pricing';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useRecentlyViewed } from '@app/composables/use-recently-viewed';
import type { RecentlyViewedProduct } from '@app/composables/use-recently-viewed';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { MESSAGES } from './recently-viewed.i18n';

// Single mobile-first UI config. Using one set of Tailwind breakpoints
// (instead of JS-branching on ``useDevice().isMobileOrTablet``) means
// the layout stays correct regardless of whether the User-Agent is
// classified as mobile — critical in dev-tools device emulation where
// the UA often stays "desktop" while the viewport is 375px.
//
// * ``min-w-0 shrink-0 grow-0`` disables flex's natural width growth so
//   slides can't exceed their ``basis-*`` share.
// * ``overflow-hidden`` + ``w-full`` on viewport/container keep the
//   carousel strictly inside the parent regardless of slide count, so
//   the homepage's ``max-w-(--container-main)`` wrapper isn't overrun.
// * Responsive slide widths: 2 visible on mobile, 3 on tablet, 5 on
//   desktop — breakpoints align with ``MAX_ITEMS = 5`` so the full
//   history fits without scroll on lg+ screens.
const carouselUI = {
  root: 'w-full max-w-full',
  viewport: 'overflow-hidden w-full',
  container: 'flex w-full',
  item: `
    min-w-0 shrink-0 grow-0 basis-1/2
    md:basis-1/3
    lg:basis-1/5
  `,
};

@Component({
  selector: 'app-webside-product-recently-viewed',
  imports: [ImgWithFallback, LinkTo, ProductPricePerUnit, UiAttrs, UiCarousel, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './recently-viewed.html',
})
export class WebsideProductRecentlyViewed {
  /** The rail's heading; left out, its own. */
  readonly heading = input<string>();

  /**
   * When rendered on a PDP, pass the current product id so the carousel
   * filters it out — otherwise you'd be recommending the page the user
   * is already on.
   */
  readonly excludeProductId = input<number | null>();

  /**
   * Max items to display (defaults to the full stored set). Provided so
   * the homepage rail can cap to fewer than the PDP rail if the design
   * calls for it later.
   */
  readonly limit = input<number>();

  /**
   * Hide the section heading — useful on surfaces like the PDP where
   * the surrounding layout already gives the rail enough context and
   * an extra ``Είδες Πρόσφατα`` label would feel redundant.
   */
  readonly hideTitle = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  protected readonly localePath = useLocalePath();

  protected readonly carouselUI = carouselUI;

  protected readonly i18n = useStoreI18n('components/variants/webside/Product/RecentlyViewed', MESSAGES);
  protected readonly mark = useBuilderMark();
  protected readonly urls = useUrls();
  protected readonly nuxtApp = useApp();
  private readonly recentlyViewed = useRecentlyViewed();

  protected readonly visibleItems = computed(() => {
    const source = this.recentlyViewed.itemsExcluding(this.excludeProductId())();
    return typeof this.limit() === 'number' ? source.slice(0, this.limit()!) : source;
  });

  // Wholesale price hydration — same client-only swap as Product/Card
  // so a B2B buyer doesn't see retail numbers right next to a wholesale
  // PDP price. The component is drawn in the browser alone, so registering
  // in a watcher (post-mount by construction) is cache-safe.
  private readonly b2BPricing = useB2BPricing();

  protected readonly pricing = (item: RecentlyViewedProduct) =>
    this.b2BPricing.pricingOf(item.id, { finalPrice: item.finalPrice, pricePerUnit: item.pricePerUnit });

  // Gracefully hide the whole section when empty — SSR renders nothing so
  // there's no CLS hit when localStorage hydrates with an empty history.
  protected readonly hasItems = computed(() => this.visibleItems().length > 0);

  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });
  protected readonly selectItem = useItemListTracking(
    () => 'recently_viewed',
    () => 'Recently viewed',
    () => this.visibleItems(),
    () => 0,
    this.listElement,
  );

  constructor() {
    watch(
      this.visibleItems,
      (items) => {
        this.b2BPricing.register(items.map((item) => item.id));
      },
      { immediate: true },
    );
  }
}
