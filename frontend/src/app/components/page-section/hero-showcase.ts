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
import { BAND_MUTED } from '@app/utils/band-ground';
import { colorSchemeClass } from '@app/utils/color-scheme';
import type { ElementGroupProps } from '@app/utils/element-types';
import { PageSectionButton } from './button';
import { PageSectionElementGroup } from './element-group';
import { PageSectionHeroShowcaseBold } from './hero-showcase-bold';

/**
 * The top of a page that sells and searches at once: a heading whose
 * second line is drawn in the accent, a sub-line, the store search, two
 * buttons, a picture (with its own phone version and link) and one
 * product to buy on the spot (`Product/Spotlight`).
 *
 * One list of parts in the order a phone reads them (heading, sub-line,
 * picture, search, buttons, product), placed into two columns on a desk
 * by CSS grid: the copy, search and buttons on the left, the picture over
 * the product on the right. A hero with neither picture nor product is a
 * single column of copy, never an empty one. `ui-page-hero` does not fit: it
 * wraps the heading, body and links in one element and puts its media in
 * a second, so the picture could not sit between the sub-line and the
 * search on a phone without drawing it twice.
 *
 * It renders the page's h1 (`HEADING_SECTION_TYPES`), both lines in one.
 * The picture is the hero's own, not a backdrop: an inline banner at its
 * own proportions, by the rule every hero follows for the phone version,
 * the description and the loading priority (`imagePartShown`, `imagePartAlt`,
 * `useLeadsPage`).
 *
 * `colorScheme` is the band's: `dark` and `light` hold it in both
 * page modes; without one it follows the page. A store without a catalogue gets
 * no search and no product; one without a cart, no buy button.
 *
 * `look: 'bold'` draws the same parts as `PageSection/HeroShowcaseBold`;
 * left out, this one. Both read the settings through
 * `useHeroShowcase`.
 */
@Component({
  selector: 'app-page-section-hero-showcase',
  imports: [
    ImgWithFallback,
    LinkTo,
    NgTemplateOutlet,
    PageSectionButton,
    PageSectionElementGroup,
    PageSectionHeroShowcaseBold,
    ProductSpotlight,
    UiAttrs,
    UiContainer,
    UiDynamic,
    UiPrimitive,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './hero-showcase.html',
})
export class PageSectionHeroShowcase {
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

  /** `bold`: the heavier, centred look (`PageSection/HeroShowcaseBold`). */
  readonly look = input<'bold'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_MUTED = BAND_MUTED;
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
      hasHeading,
      hasCopy,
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
      hasHeading,
      hasCopy,
      twoColumns,
      hasContent,
      searchField,
      promotion,
    };
  });
}
