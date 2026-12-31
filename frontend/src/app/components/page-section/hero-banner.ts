import { Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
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
import { usePromotionTracking } from '@app/composables/use-promotion-tracking';
import { BAND_MUTED } from '@app/utils/band-ground';
import { imagePartAlt, imagePartShown } from '@app/utils/builder-image';
import { colorSchemeClass } from '@app/utils/color-scheme';
import { PageSectionButton } from './button';
import { PageSectionHeroBannerLayout } from './hero-banner-layout';

/**
 * The top of a page: one picture, one promise, one ask.
 *
 * Two readings, chosen by whether the operator gave it artwork:
 * - with an image, the copy sits over the photograph and `theme` says
 *   which way it reads;
 * - without, the band is typographic on the raised surface, in the dark
 *   colour scheme when `theme` is `dark`, and `decor` adds the orbs or the
 *   gradient wash behind it.
 *
 * `layout` draws the same parts another way, in none of which the copy sits on
 * the photograph (`PageSection/HeroBannerLayout`).
 *
 * A phone crops a hero differently from a desk, so `mobileImage` is
 * a separate artwork rather than the same one squeezed. This is the
 * page's LCP: the image loads eagerly at high priority and carries
 * explicit dimensions.
 */
@Component({
  selector: 'app-page-section-hero-banner',
  imports: [PageSectionButton, PageSectionHeroBannerLayout, UiAttrs, UiContainer, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './hero-banner.html',
})
export class PageSectionHeroBanner {
  readonly heading = input<string>();
  readonly subheading = input<string>();
  readonly eyebrow = input<string>();

  /** The `image` part (`hero_banner`'s `static`). */
  readonly image = input<ImageElementProps>();

  /** The `button` parts (`hero_banner`'s `static`). */
  readonly primaryButton = input<ButtonElementProps>();

  readonly secondaryButton = input<ButtonElementProps>();

  /** Proof under the copy — "500+ orders", "24h delivery". */
  readonly stats = input<Array<{ value: string; label: string; nodeId?: string }>>();

  readonly overlayOpacity = input<number>();
  readonly decor = input<'none' | 'orbs' | 'gradient'>();
  readonly align = input<'left' | 'center', 'left' | 'center' | undefined>('center', {
    transform: orDefault<'left' | 'center'>('center'),
  });
  readonly theme = input<'light' | 'dark' | 'auto', 'light' | 'dark' | 'auto' | undefined>('auto', {
    transform: orDefault<'light' | 'dark' | 'auto'>('auto'),
  });
  readonly layout = input<'split' | 'ring' | 'card' | 'type'>();

  /** The side of the `split` layout's picture; on the right when left out. */
  readonly imagePosition = input<'left'>();

  /** The `ring` layout's letter, drawn huge and faint behind the copy. */
  readonly backdropLetter = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_MUTED = BAND_MUTED;
  protected readonly cx = cx;
  protected readonly ImgWithFallback = ImgWithFallback;

  protected readonly vm = setup(() => {
    const mark = useBuilderMark();
    const imageElement = useImageElement();
    const buttonElement = useButtonElement();
    const leadsPage = useLeadsPage();
    const headingTag = useHeroHeading();
    const { isMobileOrTablet } = useDevice();
    const picture = computed(() => imageElement(this.image()));
    const shown = computed(() => imagePartShown(picture(), isMobileOrTablet()));
    const artwork = computed(() => shown()?.path);
    /** Whether there is an image to draw: the one selected for this device, so a phone with only its own image still has one. */
    const hasImage = computed(() => !!artwork());
    const alt = computed(() => imagePartAlt(picture(), shown(), this.heading() || ''));
    const primary = computed(() =>
      buttonElement(this.primaryButton(), { color: 'secondary', variant: 'solid', size: 'xl' }),
    );
    const secondary = computed(() =>
      buttonElement(this.secondaryButton(), { color: 'neutral', variant: 'outline', size: 'xl' }),
    );
    /**
     * Copy over a photograph is light by default, because the overlay
     * darkens the artwork underneath it. `auto` on a band with no artwork
     * means the page's own text colours.
     */
    const inverted = computed(() => hasImage() && this.theme()! !== 'light');
    /**
     * `dark` with no artwork has no photograph to darken the ground, so the
     * band is drawn in the dark colour scheme instead: its ground and its
     * copy switch together (`colorSchemeClass`), never white copy on the
     * page's light ground.
     */
    const scheme = computed(() => (!hasImage() && this.theme()! === 'dark' ? colorSchemeClass('dark') : undefined));
    const centred = computed(() => this.align()! === 'center');
    /** A hero with neither copy nor artwork is not a band. */
    const hasContent = computed(() => hasImage() || !!this.heading() || !!this.subheading());
    const promotion = usePromotionTracking(() => this.heading() || this.subheading() || alt());
    return {
      mark,
      leadsPage,
      headingTag,
      isMobileOrTablet,
      picture,
      artwork,
      hasImage,
      alt,
      primary,
      secondary,
      inverted,
      scheme,
      centred,
      hasContent,
      promotion,
    };
  });
}
