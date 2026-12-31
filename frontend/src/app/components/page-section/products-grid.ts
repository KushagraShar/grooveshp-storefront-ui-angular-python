import { Component, ElementRef, computed, input, viewChild } from '@angular/core';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { ProductCard, ProductCategory } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useDesignPart } from '@app/composables/use-design-part';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { productRailKind, productRailStockQuery } from '@app/utils/product-rail';
import type { ProductGridPartInput } from '@app/utils/variant-registry';
import { PageSectionBand } from './band';
import { MESSAGES } from './products-grid.i18n';

/**
 * Products as a grid rather than a rail.
 *
 * The same list as `products_slider` — a band the operator wants read
 * in one glance instead of swiped. The products arrive read (`products`,
 * a data setting the page route resolved), so the band fetches nothing and
 * draws the same on the server and in the browser.
 *
 * The whole band disappears when the list comes back empty: its block
 * declares that, and a heading over nothing is what a brand-new store used
 * to show.
 *
 * The list is the design's (`product_grid`, `resolvePart`): its own card in the
 * columns that card was laid out for.
 */
@Component({
  selector: 'app-page-section-products-grid',
  imports: [PageSectionBand, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './products-grid.html',
})
export class PageSectionProductsGrid {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`static`); hidden, none. */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly showAddToCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly surface = input<'default' | 'muted'>();
  readonly colorScheme = input<SectionColorScheme>();

  /** How many of the products a phone shows, the first ones; all of them when unset. */
  readonly phoneLimit = input<number>();

  /** The categories a last tile of the grid lists, on a desk (`PageSection/ProductsCategoryTile`). */
  readonly categoryTile = input<ResolvedQuery<ProductCategory, DataDescriptor<'category'>>>();

  /** The category tile's small line above its heading; left out, the tile's own. */
  readonly categoryTileEyebrow = input<string>();

  /** The category tile's heading; left out, the tile's own. */
  readonly categoryTileTitle = input<string>();

  /** The text of the category tile's link to the whole shop; left out, the tile's own. */
  readonly categoryTileLinkLabel = input<string>();

  /** The band's bold look (`PageSection/BandBold`): on a phone its link is a button under the grid. */
  readonly look = input<'bold'>();

  /** What the band lists: the products, and the rule or hand-picked list they came from. */
  readonly products = input.required<ResolvedQuery<ProductCard, DataDescriptor<'product'>>>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  private readonly listElement = viewChild<unknown, ElementRef<HTMLElement>>('listElementRef', { read: ElementRef });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/ProductsGrid', MESSAGES);
    const localePath = useLocalePath();
    const buttonElement = useButtonElement();
    const grid = useDesignPart('product_grid');
    const list = computed<ProductGridPartInput>(() => ({
      items: this.products().items,
      showAddToCart: this.showAddToCart(),
      phoneLimit: this.phoneLimit(),
      categories: this.categoryTile()?.items ?? [],
      tile: {
        eyebrow: this.categoryTileEyebrow(),
        title: this.categoryTileTitle(),
        linkLabel: this.categoryTileLinkLabel(),
      },
    }));
    /** "See all", the `seeAllButton` part: left empty, all products, filtered to what is in stock when the rule hides sold-out ones. */
    const seeAll = computed(() =>
      buttonElement(this.seeAllButton(), bandButtonLook(this.surface(), this.look()), {
        label: t('all_products'),
        to: localePath({ path: '/products', query: productRailStockQuery(this.products().descriptor) }),
      }),
    );
    const label = computed(() => this.heading() || t(`heading.${productRailKind(this.products().descriptor)}`));
    // The store's own heading, else the rail's kind: a translated fallback would split one list by language.
    useItemListTracking(
      () => undefined,
      () => this.heading() || productRailKind(this.products().descriptor),
      () => this.products().items,
      () => 0,
      this.listElement,
    );
    return { t, grid, list, seeAll, label };
  });
}
