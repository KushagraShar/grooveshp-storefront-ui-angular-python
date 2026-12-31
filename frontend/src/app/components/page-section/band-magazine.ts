import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { SectionColorScheme } from '@shared/types/builder';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { bandGroundClass } from '@app/utils/band-ground';
import type { BandGround } from '@app/utils/band-ground';
import type { BandTexts } from '@app/utils/band-texts';
import { colorSchemeClass } from '@app/utils/color-scheme';
import { PageSectionButton } from './button';
import { PageSectionEyebrow } from './eyebrow';
import { PageSectionHeadline } from './headline';

/**
 * The band a section draws in its magazine look (`look: 'magazine'`, every
 * design): a wide measure, generous space and no rules against its neighbours.
 * The heading in large display type stands on the left, with the sub-line and
 * the "see all" link beside it on a desk and under it on a phone.
 *
 * "See all" is a bold underlined text link with an arrow while the merchant
 * chooses none of its colour, style, size and icon; a choice draws it as that
 * button.
 *
 * `data-band-ground` names the ground, for a band that closes the space to one
 * of the same ground above it (`closeUp`: a call to action after the band it
 * belongs to, whose own padding spaces it already; `data-close-up` asks for it,
 * `hosts.css` finds the neighbour). A band in a colour scheme or a colour of its
 * own (`ownColour`) names none: it only shares the name.
 */
@Component({
  selector: 'app-page-section-band-magazine',
  imports: [LinkTo, NgTemplateOutlet, PageSectionButton, PageSectionEyebrow, PageSectionHeadline, UiAttrs, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './band-magazine.html',
})
export class PageSectionBandMagazine {
  readonly surface = input<BandGround, BandGround | undefined>('default', {
    transform: orDefault<BandGround>('default'),
  });
  readonly colorScheme = input<SectionColorScheme>();
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /** "See all", as drawn: the section's `seeAllButton` part (`useButtonElement`). */
  readonly button = input<ButtonElement>();

  /** The settings those words are, for the editor's canvas. */
  readonly texts = input<BandTexts>();

  /** `sm` is the rhythm of bands of one ground that follow each other. */
  readonly padding = input<'sm' | 'md', 'sm' | 'md' | undefined>('md', { transform: orDefault<'sm' | 'md'>('md') });

  readonly closeUp = input(false, { transform: booleanAttribute });

  /** The caller paints the band in a colour of the store's own. */
  readonly ownColour = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** Its content, by the name `default`, where code draws it (`UiDynamic`) and there are no tags to put it between. */
  readonly slotTemplates = input<SlotMap>();

  protected readonly colorSchemeClass = colorSchemeClass;
  protected readonly bandGroundClass = bandGroundClass;
  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
  protected readonly aside = computed(() => !!(this.subheading() || this.button()));

  /** The band's own text link: the merchant chose neither colour, style, size nor icon, and the button leads somewhere. */
  protected readonly textLink = computed(
    () => !!this.button()?.ownLook && this.button()!.ownSize && !this.button()!.icon && !this.button()!.action,
  );

  /** Muted text does not read on the primary tint. */
  protected readonly lineColour = computed(() => (this.surface()! === 'primary' ? 'text-highlighted' : 'text-muted'));

  protected readonly named = computed(() => (this.colorScheme() || this.ownColour() ? undefined : this.surface()!));
}
