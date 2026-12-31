import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { inputsOf, setup } from '@core/lifecycle';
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
import type { ProductCard } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import type { ResolvedRef } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductSpotlight } from '@app/components/product/spotlight';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useDesignPart } from '@app/composables/use-design-part';
import { useHeroShowcase } from '@app/composables/use-hero-showcase';
import type { ImageElementProps } from '@app/composables/use-image-element';
import { useHeroHeading, useLeadsPage } from '@app/composables/use-page-section-placement';
import { usePromotionTracking } from '@app/composables/use-promotion-tracking';
import type { SearchElementProps } from '@app/composables/use-search-element';
import { colorSchemeClass } from '@app/utils/color-scheme';
import type { ElementGroupProps } from '@app/utils/element-types';
import { PageSectionButton } from './button';
import { PageSectionElementGroup } from './element-group';

/**
 * `hero_showcase` in its bold look (`look: 'bold'`), every design: the same
 * parts as `PageSection/HeroShowcase` (`useHeroShowcase`), drawn heavier:
 * a 36px heading on a phone and 56px on a desk at 800, the copy centred
 * against the picture and the product on a desk (the grid's two `1fr` rows
 * above and below the copy take up the difference), a white search field with
 * its own button, 48px buttons with the main one in the accent's deep shade
 * and an arrow, the accent's graph paper behind, and the product in its bold
 * card (`Product/SpotlightBold`).
 *
 * One list of parts in the order a phone reads them (heading, sub-line,
 * picture, search, buttons, product), placed into two columns on a desk by
 * CSS grid. It renders the page's h1 (`HEADING_SECTION_TYPES`).
 */
@Component({
  selector: 'app-page-section-hero-showcase-bold',
  imports: [
    ImgWithFallback,
    LinkTo,
    NgTemplateOutlet,
    PageSectionButton,
    PageSectionElementGroup,
    ProductSpotlight,
    UiAttrs,
    UiContainer,
    UiDynamic,
    UiPrimitive,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './hero-showcase-bold.html',
})
export class PageSectionHeroShowcaseBold {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();

  /** The heading's second line, in the accent. */
  readonly headingAccent = input<string>();

  readonly subheading = input<string>();

  /** The `image` part, read by `useHeroShowcase`. */
  readonly image = input<ImageElementProps>();

  /** The `search` part, read by `useHeroShowcase`. */
  readonly search = input<SearchElementProps>();

  /** The `button` parts, read by `useHeroShowcase`. */
  readonly primaryButton = input<ButtonElementProps>();

  readonly secondaryButton = input<ButtonElementProps>();

  /** The `element_group` part: the elements a merchant added, drawn by `PageSection/ElementGroup`. */
  readonly extras = input<ElementGroupProps>();

  readonly product = input<ResolvedRef<ProductCard>>();
  readonly showAddToCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly colorScheme = input<SectionColorScheme>();

  /** Always `bold` here: the setting that chose this look. */
  readonly look = input<'bold'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly colorSchemeClass = colorSchemeClass;
  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const mark = useBuilderMark();
    const leadsPage = useLeadsPage();
    const headingTag = useHeroHeading();
    const {
      picture,
      shown,
      alt,
      linkName,
      pictureLink,
      spotlight,
      search,
      buttons,
      hasCopy,
      hasHeading,
      twoColumns,
      hasContent,
    } = useHeroShowcase(
      inputsOf({
        eyebrow: this.eyebrow,
        heading: this.heading,
        headingAccent: this.headingAccent,
        subheading: this.subheading,
        image: this.image,
        search: this.search,
        primaryButton: this.primaryButton,
        secondaryButton: this.secondaryButton,
        extras: this.extras,
        product: this.product,
        showAddToCart: this.showAddToCart,
        colorScheme: this.colorScheme,
        look: this.look,
      }),
    );
    /** The store's own search field: the header's search, in every design. */
    const searchField = useDesignPart('search_field');
    const promotion = usePromotionTracking(
      () => [this.heading(), this.headingAccent()].filter(Boolean).join(' ') || this.subheading(),
    );
    return {
      mark,
      leadsPage,
      headingTag,
      picture,
      shown,
      alt,
      linkName,
      pictureLink,
      spotlight,
      search,
      buttons,
      hasCopy,
      hasHeading,
      twoColumns,
      hasContent,
      searchField,
      promotion,
    };
  });
}
