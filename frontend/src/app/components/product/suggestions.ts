import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { ContextNode } from '@core/context';
import { inputsOf, setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPageGrid } from '@ui/page-grid/page-grid';
import type { Product, SurfaceEnum } from '@shared/openapi/types.gen';
import { PageSectionBand } from '@app/components/page-section/band';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useProductSuggestions } from '@app/composables/use-product-suggestions';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductCard } from './card';
import { MESSAGES } from './suggestions.i18n';

/**
 * Products the recommendation engine pairs with this one, as a grid of
 * product cards: two across on a phone, four on a desktop.
 *
 * With `band`, the section is a full-width page band of its own (the
 * product page); without it, a plain section inside the caller's
 * container (the cart). The band is drawn only once there are products,
 * so a product the engine has nothing for leaves no empty band behind.
 */
@Component({
  selector: 'app-product-suggestions',
  imports: [NgTemplateOutlet, PageSectionBand, ProductCard, UiAttrs, UiPageGrid],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './suggestions.html',
})
export class ProductSuggestions {
  /**
   * Which slot the engine answers for. Selects the merchant's chain,
   * limit and minimum fill for this placement.
   */
  readonly surface = input.required<SurfaceEnum>();

  /**
   * The product the shopper is looking at. Without one (and without
   * ``seedIds``) the strip asks for the surface's store-wide answer —
   * the empty cart.
   */
  readonly seedId = input<number>();

  /**
   * The basket the engine answers for — the cart page passes the cart's
   * product ids. An empty list asks nothing.
   */
  readonly seedIds = input<readonly number[]>();

  /**
   * Override the slot's limit (capped at 12 by the API).
   */
  readonly limit = input<number>();

  /**
   * Hide the section heading where the surrounding layout already
   * gives the grid enough context.
   */
  readonly hideTitle = input(false, { transform: booleanAttribute });

  /** Render as a full-width page band. */
  readonly band = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly suggestionStrip = viewChild('suggestionStripRef', { read: ElementRef<HTMLElement> });
  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Product/Suggestions', MESSAGES);
    const { data, onCardClick } = useProductSuggestions(
      inputsOf({
        surface: this.surface,
        seedId: this.seedId,
        seedIds: this.seedIds,
        limit: this.limit,
        hideTitle: this.hideTitle,
        band: this.band,
      }),
      this.suggestionStrip,
    );
    const products = computed<readonly Product[]>(() => (data()?.items ?? []).map((item) => item.product));
    const hasItems = computed(() => products().length > 0);
    const title = computed(() => t(`title.${this.surface()}`));
    const titleId = `product-suggestions-${this.surface()}`;
    useItemListTracking(
      () => titleId,
      () => 'Product suggestions',
      () => products(),
      () => 0,
      this.listElement,
    );
    return { onCardClick, products, hasItems, title, titleId };
  });
}
