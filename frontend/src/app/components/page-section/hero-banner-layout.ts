import { Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiPrimitive } from '@ui/core/primitive';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useDevice } from '@app/composables/use-device';
import { useImageElement } from '@app/composables/use-image-element';
import type { ImageElementProps } from '@app/composables/use-image-element';
import { useHeroHeading, useLeadsPage } from '@app/composables/use-page-section-placement';
import { usePromotionTracking, useTrackingSection } from '@app/composables/use-promotion-tracking';
import { BAND_ACCENT, bandGroundClass } from '@app/utils/band-ground';
import { imagePartAlt, imagePartShown } from '@app/utils/builder-image';
import { colorSchemeClass } from '@app/utils/color-scheme';
import { PageSectionEyebrow } from './eyebrow';
import { PageSectionHeroBannerFacts } from './hero-banner-facts';

/**
 * `hero_banner` in one of its layouts (`layout`), every design. The copy never
 * sits on the photograph: it always has a ground of its own.
 *
 * - `split`: the whole photograph beside the copy, on the page's own ground,
 *   under it below `lg`. The copy may run to a few paragraphs, so its line
 *   breaks are kept.
 * - `ring`: the store's primary tint, the copy beside the photograph in a
 *   dashed ring. `decor` orbs are three dots on the ring, and `backdropLetter`
 *   a letter drawn huge and faint behind the copy.
 * - `card`: the photograph from edge to edge with a card of the copy pulled up
 *   over its lower edge. Below the page's first section its heading is an h2:
 *   it is a band in the middle of a page then (`ownsHeading` in
 *   `shared/page-sections.ts` says the same).
 * - `type`: the copy alone, large, on the muted ground; also what the others
 *   are without a photograph to show.
 *
 * The card is pulled up by exactly its own padding, so the photograph's lower
 * edge never crosses a line of its text: axe cannot tell what a paragraph is
 * painted on when one line has the photograph behind it and the next does not.
 * The letter is the band's own `::before` for the same reason, clipped by it.
 */
@Component({
  selector: 'app-page-section-hero-banner-layout',
  imports: [PageSectionEyebrow, PageSectionHeroBannerFacts, UiAttrs, UiContainer, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  styleUrl: './hero-banner-layout.css',
  templateUrl: './hero-banner-layout.html',
})
export class PageSectionHeroBannerLayout {
  readonly layout = input.required<'split' | 'ring' | 'card' | 'type'>();
  readonly imagePosition = input<'left'>();
  readonly heading = input<string>();
  readonly subheading = input<string>();
  readonly eyebrow = input<string>();
  readonly image = input<ImageElementProps>();
  readonly primaryButton = input<ButtonElementProps>();
  readonly secondaryButton = input<ButtonElementProps>();
  readonly stats = input<Array<{ value: string; label: string; nodeId?: string }>>();
  readonly decor = input<'none' | 'orbs' | 'gradient'>();
  readonly backdropLetter = input<string>();
  readonly theme = input<'light' | 'dark' | 'auto'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly bandGroundClass = bandGroundClass;
  protected readonly cx = cx;
  protected readonly ImgWithFallback = ImgWithFallback;
  protected readonly BAND_ACCENT = BAND_ACCENT;

  protected readonly vm = setup(() => {
    const mark = useBuilderMark();
    const leadsPage = useLeadsPage();
    const place = useTrackingSection();
    const { isMobileOrTablet } = useDevice();
    const imageElement = useImageElement();
    const buttonElement = useButtonElement();
    const picture = computed(() => imageElement(this.image()));
    const shown = computed(() => imagePartShown(picture(), isMobileOrTablet()));
    const alt = computed(() => imagePartAlt(picture(), shown(), this.heading() || ''));
    const drawn = computed(() => (shown() ? this.layout() : 'type'));
    const ring = computed(() => drawn() === 'ring');
    /** Whether the section is the first of its page: its photograph is what a visitor sees first. */
    const first = computed(() => (place?.().position ?? 0) === 0);
    const ownHeading = useHeroHeading();
    const headingTag = computed(() => (this.layout() === 'card' && !first() ? 'h2' : ownHeading()));
    /**
     * Whether the photograph is on screen as the page opens, so asked for before the rest. A split one is beside the copy
     * on a desk; under it, on a phone or a tablet, the browser decides by where it lies.
     */
    const urgent = computed(() => {
      if (!leadsPage) return false;
      if (drawn() === 'card') return first();
      return drawn() !== 'split' || !isMobileOrTablet();
    });
    /** `dark` holds the band in the dark scheme on either page mode, copy and ground together. */
    const scheme = computed(() => (this.theme() === 'dark' ? colorSchemeClass('dark') : undefined));
    // On the card, which holds a line or two, the first button is a text link.
    const primary = computed(() =>
      buttonElement(
        this.primaryButton(),
        drawn() === 'card'
          ? { color: 'neutral', variant: 'link', size: 'xl' }
          : { color: 'neutral', variant: 'solid', size: 'xl' },
      ),
    );
    const secondary = computed(() =>
      buttonElement(this.secondaryButton(), { color: 'neutral', variant: 'outline', size: 'xl' }),
    );
    const promotion = usePromotionTracking(() => this.heading() || this.subheading() || alt());
    return {
      mark,
      leadsPage,
      picture,
      shown,
      alt,
      drawn,
      ring,
      headingTag,
      urgent,
      scheme,
      primary,
      secondary,
      promotion,
    };
  });
}
