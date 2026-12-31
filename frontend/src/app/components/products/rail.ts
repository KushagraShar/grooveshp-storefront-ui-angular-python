import { booleanAttribute, Component, input } from '@angular/core';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ProductCard } from '@shared/openapi/types.gen';
import { useDesignPart } from '@app/composables/use-design-part';
import { useDevice } from '@app/composables/use-device';

/**
 * The arrows sit on the rail's own edges, not above it: the band's
 * heading row already ends in a "see all" link, and controls parked at
 * `-top-14 end-0` landed on top of it (a measured 48px overlap at
 * 1440). A third of the way down centres them on the product IMAGE
 * rather than the whole card, whose lower half is text and a buy
 * button.
 *
 * The rail's gaps are its items' own `px-2`, taken back by the `-mx-2` on
 * the carousel. The theme's own gaps are `ps-4` on the items, which `px-2`
 * replaces, and `-ms-4` on the container, which nothing replaced until
 * `ms-0` here: it pulled the first card 16px left of the heading, and the
 * viewport cut off 8px of it.
 *
 * The viewport clips, so it takes room above and below for a design's card
 * that grows and casts a shadow on hover, and gives it back to the layout.
 * The items stretch, so a card that fills its slide lines up with its
 * neighbours when one of them says more (a sold-out product's restock alert).
 */
const carouselUi = {
  viewport: '-my-3 py-3',
  container: 'ms-0 items-stretch',
  item: `
    basis-[78%] px-2
    sm:basis-1/2
    lg:basis-1/3
    xl:basis-1/4
  `,
  // The `sm:` values are not redundant: the carousel's own
  // horizontal variant sets `sm:-start-12`/`sm:-end-12`, and a
  // breakpoint-less override does not replace a breakpointed class —
  // both survive the merge, and the arrows hung 48px outside the
  // container, scrolling the page sideways by 24px at 1440.
  prev: 'start-1 sm:start-1 top-1/3 -translate-y-1/2 shadow-lg',
  next: 'end-1 sm:end-1 top-1/3 -translate-y-1/2 shadow-lg',
};

const arrowButton = {
  color: 'neutral' as const,
  variant: 'solid' as const,
  size: 'md' as const,
  square: true,
};

/**
 * Products as a swipeable rail. Presentational — the band above gets
 * them read (a data setting the page route resolved), because it has to
 * know whether to render its heading at all. The card is the design's
 * (`product_card`, `resolvePart`).
 */
@Component({
  selector: 'app-products-rail',
  imports: [UiCarousel, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './rail.html',
})
export class ProductsRail {
  readonly products = input.required<ProductCard[]>();
  readonly showArrows = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly showDots = input(false, { transform: booleanAttribute });
  readonly showAddToCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  protected readonly carouselUi = carouselUi;
  protected readonly arrowButton = arrowButton;

  protected readonly device = useDevice();
  protected readonly card = useDesignPart('product_card');
}
