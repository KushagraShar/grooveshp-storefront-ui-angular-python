import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { SectionColorScheme } from '@shared/types/builder';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { BAND_MUTED, bandGroundClass } from '@app/utils/band-ground';
import type { BandGround } from '@app/utils/band-ground';
import type { BandTexts } from '@app/utils/band-texts';
import { colorSchemeClass } from '@app/utils/color-scheme';
import { PageSectionBandBold } from './band-bold';
import { PageSectionBandMagazine } from './band-magazine';
import { PageSectionButton } from './button';

const ALIGNED = { center: 'flex-col items-center text-center', end: 'flex-col items-end text-end' } as const;

/**
 * The frame every page-builder section renders inside.
 *
 * A page built from sections is a stack of full-width BANDS: each owns
 * the viewport's width, its own ground, and a rule against its
 * neighbour. The container lives INSIDE the band rather than around the
 * stack, which is what lets one section paint edge to edge (a hero, a
 * photo strip) while the next keeps the store's measure.
 *
 * `surface` alternates the warm ground (`muted`) and the white raised
 * band (`default`), which carries a hairline above and below as the
 * design draws it, one between two of them (`band-ruled`, `main.css`); `inverted` is the ink band (the offers). The ground
 * and the white are one step apart in both colour modes on purpose
 * (`src/styles/main.css`). The other grounds are `bandGroundClass`'s:
 * on `primary` the muted text would not read, so the heading row's lines take
 * the page's strongest text there.
 *
 * The heading block is here rather than in each section because it is
 * the same three lines everywhere — eyebrow, heading, standfirst — and
 * because a section that writes its own drifts, with no way to add a
 * line under it or a link beside it.
 *
 * Below `sm` the heading row stacks: the heading and its sub-line take the
 * whole width and the link goes under them, where beside them it squeezed a
 * heading into a word per line at 390px. The link's hit area is at least
 * 44px tall there (WCAG 2.5.8 target size, 2.5.5 on a phone); from `sm` up
 * the row and the link are as they were.
 *
 * `look: 'bold'` hands the band to `PageSection/BandBold`, the heavier heading
 * row of a section set in its bold look, and `look: 'magazine'` to
 * `PageSection/BandMagazine`; left out, this one.
 */
@Component({
  selector: 'app-page-section-band',
  imports: [
    NgTemplateOutlet,
    PageSectionBandBold,
    PageSectionBandMagazine,
    PageSectionButton,
    UiAttrs,
    UiContainer,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './band.html',
})
export class PageSectionBand {
  /** Which page surface this band paints. */
  readonly surface = input<BandGround | 'inverted', BandGround | 'inverted' | undefined>('default', {
    transform: orDefault<BandGround | 'inverted'>('default'),
  });

  /**
   * The colour scheme the band is drawn in: `light` or `dark` in both of the
   * page's modes, every token inside with it (`colorSchemeClass`), or the
   * page's own.
   */
  readonly colorScheme = input<SectionColorScheme>();

  /** Small line above the heading. */
  readonly eyebrow = input<string>();

  readonly heading = input<string>();

  /** One line under the heading. */
  readonly subheading = input<string>();

  /**
   * The link at the end of the heading row ("See all"), as drawn: the
   * section's `seeAllButton` part (`useButtonElement`). A colour or style the
   * merchant left to the band is the band's own: neutral, outlined, or solid
   * in the volt on the ink band, with its arrow.
   */
  readonly button = input<ButtonElement>();

  /** The settings those words are, for the editor's canvas. */
  readonly texts = input<BandTexts>();

  /** Vertical rhythm. `none` is for a band that paints its own. */
  readonly padding = input<'none' | 'sm' | 'md', 'none' | 'sm' | 'md' | undefined>('md', {
    transform: orDefault<'none' | 'sm' | 'md'>('md'),
  });

  /**
   * `lg` is the heading of a band that leads with it (the offers): set
   * larger, and on a phone its link goes under it rather than beside.
   */
  readonly headingSize = input<'md' | 'lg', 'md' | 'lg' | undefined>('md', { transform: orDefault<'md' | 'lg'>('md') });

  /** Where the heading row stands, over content that stands there too: left out, at the edge the text is read from. */
  readonly align = input<'center' | 'end'>();

  /** `narrow`: the heading row and what is under it in a column in the middle of the page, for prose (WCAG 1.4.8: 80 characters a line). */
  readonly width = input<'narrow'>();

  /** Drop the container for a band that runs edge to edge. */
  readonly bleed = input(false, { transform: booleanAttribute });

  /** The section's look: `PageSection/BandBold` or `PageSection/BandMagazine`. */
  readonly look = input<'bold' | 'magazine'>();

  /** In the bold look: where the link goes on a phone (`PageSection/BandBold`). */
  readonly phoneCta = input<'inline' | 'below' | 'none'>();

  /** In the bold look: a shorter link text for the phone's row. */
  readonly phoneCtaText = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly colorSchemeClass = colorSchemeClass;
  protected readonly BAND_MUTED = BAND_MUTED;
  protected readonly bandGroundClass = bandGroundClass;
  protected readonly cx = cx;
  protected readonly ALIGNED = ALIGNED;

  protected readonly mark = useBuilderMark();

  /** The bold look keeps to the page's surfaces. */
  protected readonly boldSurface = computed(() => {
    const surface = this.surface();
    return surface === 'muted' || surface === 'inverted' ? surface : 'default';
  });

  /** The colour of the heading row's small lines. */
  protected readonly lineColour = computed(() => (this.surface()! === 'primary' ? 'text-highlighted' : 'text-muted'));
}
