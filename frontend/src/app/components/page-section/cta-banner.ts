import { Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { styleText } from '@ui/core/style-text';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { readableTextOn, relativeLuminance } from '@shared/utils/contrast';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useElementGroup } from '@app/composables/use-element-group';
import { usePromotionTracking } from '@app/composables/use-promotion-tracking';
import { BAND_ACCENT_BUTTON } from '@app/utils/band-ground';
import { colorSchemeClass } from '@app/utils/color-scheme';
import type { ElementGroupProps } from '@app/utils/element-types';
import { PageSectionBand } from './band';
import { PageSectionBandMagazine } from './band-magazine';
import { PageSectionButton } from './button';
import { PageSectionElementGroup } from './element-group';

/**
 * One ask, alone on a band.
 *
 * A STATEMENT: the heading and its one line on the left, the action
 * on the right, the way a band's own heading row is laid out — not a
 * centred stack, whose own vertical padding would add to the band's.
 *
 * `surface` is how a page separates this band from the one above it.
 * `backgroundColor` is the operator's own hex and overrides the
 * surface — and, because a hex says nothing about the text on top of
 * it, the copy takes whichever colour clears AA on it, in both colour
 * modes. A dark navy with the page's ordinary heading colour on it is
 * unreadable, and so is white on a mid-tone terracotta.
 *
 * The button is the `primaryButton` part (`useButtonElement`): the accent's
 * large solid button, or white on a dark hex, while the merchant chooses
 * neither its colour nor its style.
 *
 * In the magazine look (`look: 'magazine'`) the same parts stand in a dashed box
 * on `PageSection/BandMagazine`, which closes the space to a band of its own
 * ground above it: the box then ends that band's page instead of opening one.
 */
@Component({
  selector: 'app-page-section-cta-banner',
  imports: [PageSectionButton, PageSectionElementGroup, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './cta-banner.html',
})
export class PageSectionCtaBanner {
  readonly heading = input<string>();
  readonly description = input<string>();
  readonly primaryButton = input<ButtonElementProps>();

  /** The `element_group` part: the elements a merchant added, under the copy. */
  readonly extras = input<ElementGroupProps>();

  readonly backgroundColor = input<string>();
  readonly surface = input<'default' | 'muted'>();
  readonly look = input<'magazine'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly PageSectionBandMagazine = PageSectionBandMagazine;
  protected readonly styleText = styleText;
  protected readonly cx = cx;
  protected readonly BAND_ACCENT_BUTTON = BAND_ACCENT_BUTTON;
  protected readonly PageSectionBand = PageSectionBand;

  protected readonly vm = setup(() => {
    const mark = useBuilderMark();
    const buttonElement = useButtonElement();
    const groupElements = useElementGroup();
    /** Whether the slot holds an element that draws something: the band is for it alone otherwise. */
    const hasExtras = computed(() => groupElements(this.extras()).length > 0);
    /**
     * The copy's colour on the operator's `#RRGGBB` (the only shape the
     * props schema admits), set on the band so the heading and its line
     * inherit it. The page's own text colours flip with the colour mode;
     * the operator's hex does not, so neither may the copy on it.
     */
    const copyColor = computed(() => (this.backgroundColor() ? readableTextOn(this.backgroundColor()!) : undefined));
    /** Copy lighter than the band means a dark band, which takes a white button. */
    const isDarkBackground = computed(
      () =>
        !!this.backgroundColor() &&
        !!copyColor() &&
        relativeLuminance(copyColor()!) > relativeLuminance(this.backgroundColor()!),
    );
    /**
     * The slot's elements follow the colour mode of the page, and the operator's hex does not: on a hex band they are held in the scheme of the band itself
     * (the copy's own rule, `isDarkBackground`), so a badge or a notice is drawn for the ground it sits on.
     */
    const extrasScheme = computed(() =>
      this.backgroundColor() ? colorSchemeClass(isDarkBackground() ? 'dark' : 'light') : undefined,
    );
    const button = computed(() =>
      buttonElement(this.primaryButton(), {
        color: isDarkBackground() ? 'neutral' : 'secondary',
        variant: 'solid',
        size: 'xl',
      }),
    );
    const promotion = usePromotionTracking(() => this.heading() || this.description());
    const drawn = computed(() => !!(this.heading() || this.description() || button() || hasExtras()));
    /** The operator's hex on the band, and the copy's colour on it. */
    const bandStyle = computed(() =>
      this.backgroundColor() ? { backgroundColor: this.backgroundColor()!, color: copyColor() } : undefined,
    );
    return { mark, isDarkBackground, extrasScheme, button, promotion, drawn, bandStyle };
  });
}
