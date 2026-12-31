import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { SectionColorScheme } from '@shared/types/builder';
import { useBandFlow } from '@app/composables/use-band-flow';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { BAND_MUTED } from '@app/utils/band-ground';
import type { BandTexts } from '@app/utils/band-texts';
import { colorSchemeClass } from '@app/utils/color-scheme';
import { PageSectionButton } from './button';

/**
 * The band a section draws in its bold look (`look: 'bold'`, every design):
 * `PageSection/Band`'s frame with a heavier heading row. The eyebrow in the
 * accent, in capitals; the heading at 26px on a phone and 34px on a desk, at
 * 800; the sub-line on a desk only; "see all" as an accent text link with its
 * arrow (the merchant's colour, style, size or icon draw it as that button instead),
 * and on a phone where the section asks for it (`phoneCta`): beside the
 * heading, as a full-width button under what the band lists, or nowhere.
 *
 * Laid out `open` by its shell (`useBandFlow`), bold bands share the page's
 * ground without rules, each spaced from the one above by its top padding;
 * otherwise each keeps `PageSection/Band`'s surface, rules and padding.
 */
@Component({
  selector: 'app-page-section-band-bold',
  imports: [LinkTo, NgTemplateOutlet, PageSectionButton, UiAttrs, UiContainer, UiDynamic, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './band-bold.html',
})
export class PageSectionBandBold {
  readonly surface = input<'default' | 'muted' | 'inverted', 'default' | 'muted' | 'inverted' | undefined>('default', {
    transform: orDefault<'default' | 'muted' | 'inverted'>('default'),
  });
  readonly colorScheme = input<SectionColorScheme>();
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /**
   * "See all", as drawn: the section's `seeAllButton` part
   * (`useButtonElement`). With neither colour, style, size nor icon chosen it
   * is the band's accent text link; a choice draws it as that button.
   */
  readonly button = input<ButtonElement>();

  /** The settings those words are, for the editor's canvas. */
  readonly texts = input<BandTexts>();

  readonly padding = input<'none' | 'sm' | 'md', 'none' | 'sm' | 'md' | undefined>('md', {
    transform: orDefault<'none' | 'sm' | 'md'>('md'),
  });
  readonly bleed = input(false, { transform: booleanAttribute });

  /** Where the link goes on a phone: beside the heading, under the content as a button, or nowhere. */
  readonly phoneCta = input<'inline' | 'below' | 'none', 'inline' | 'below' | 'none' | undefined>('inline', {
    transform: orDefault<'inline' | 'below' | 'none'>('inline'),
  });

  /** The link's text on a phone, beside the heading ("All") or as the button under the content ("See all products"). */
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
  protected readonly cx = cx;
  protected readonly PageSectionButton = PageSectionButton;

  protected readonly mark = useBuilderMark();
  protected readonly open = useBandFlow() === 'open';

  /** The band's own text link: the merchant chose neither colour, style, size nor icon, and the button leads somewhere. */
  protected readonly textLink = computed(
    () => !!this.button()?.ownLook && this.button()!.ownSize && !this.button()!.icon && !this.button()!.action,
  );
}
