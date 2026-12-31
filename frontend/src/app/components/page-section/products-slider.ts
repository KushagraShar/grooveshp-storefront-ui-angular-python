import { Component, ElementRef, computed, input, viewChild } from '@angular/core';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { ProductCard } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { ProductsRail } from '@app/components/products/rail';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PRODUCT_LISTING_SORT, productRailKind, productRailStockQuery } from '@app/utils/product-rail';
import { PageSectionBand } from './band';
import { MESSAGES } from './products-slider.i18n';

/**
 * A rail of products, with a heading that says what it draws.
 *
 * The products arrive read (`products`, a data setting the page route
 * resolved), with the rule or hand-picked list they came from: the order of a
 * rule is what makes two rails on one homepage two different bands, and it
 * names this one.
 *
 * The whole band disappears when the list comes back empty: its block
 * declares that, and a heading over nothing is what a brand-new store used
 * to show.
 *
 * The rail draws the design's own card (`Products/Rail`).
 */
@Component({
  selector: 'app-page-section-products-slider',
  imports: [PageSectionBand, ProductsRail, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './products-slider.html',
})
export class PageSectionProductsSlider {
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`products_slider`'s `static`); hidden, none. */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly showAddToCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly surface = input<'default' | 'muted'>();
  readonly colorScheme = input<SectionColorScheme>();

  /** What the band lists: the products, and the rule or hand-picked list they came from. */
  readonly products = input.required<ResolvedQuery<ProductCard, DataDescriptor<'product'>>>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  private readonly listElement = viewChild<unknown, ElementRef<HTMLElement>>('listElementRef', { read: ElementRef });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/ProductsSlider', MESSAGES);
    const localePath = useLocalePath();
    const buttonElement = useButtonElement();
    const kind = computed(() => productRailKind(this.products().descriptor));
    /** The operator's words first; otherwise one that fits what the band lists. */
    const label = computed(() => this.heading() || t(`heading.${kind()}`));
    /**
     * "See all", the `seeAllButton` part. Only the operator's own link replaces
     * where it goes; otherwise it is the listing sorted as the rail is
     * (`PRODUCT_LISTING_SORT`), filtered to what is in stock when the rule hides
     * sold-out products (`productRailStockQuery`), whatever words the operator
     * gave it. Without their words it says which listing (what tells three rails
     * on one page apart), and the generic label where there is no listing sort or
     * the link is the operator's.
     */
    const seeAll = computed(() => {
      const sort = PRODUCT_LISTING_SORT[kind()];
      const query = { ...(sort && { sort }), ...productRailStockQuery(this.products().descriptor) };
      const listing = Object.keys(query).length ? localePath({ path: '/products', query }) : localePath('products');
      return buttonElement(this.seeAllButton(), bandButtonLook(this.surface()), {
        label: sort && !this.seeAllButton()?.to ? t(`all.${kind()}`) : t('all_products'),
        to: listing,
      });
    });
    // The store's own heading, else the rail's kind: a translated fallback would split one list by language.
    useItemListTracking(
      () => undefined,
      () => this.heading() || kind(),
      () => this.products().items,
      () => 0,
      this.listElement,
    );
    return { label, seeAll };
  });
}
