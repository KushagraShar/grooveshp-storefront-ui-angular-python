import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageColumns } from '@ui/page-columns/page-columns';
import type { FeatureMarker } from '@shared/types/builder';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { bandGroundClass } from '@app/utils/band-ground';
import type { BandGround } from '@app/utils/band-ground';
import { BAND_TEXTS } from '@app/utils/band-texts';
import type { FeatureItemProps } from '@app/utils/feature-item';
import { PHONE_ROW_ITEM } from '@app/utils/phone-row';
import { unevenColumnsClass } from '@app/utils/uneven-columns';
import { PageSectionBandMagazine } from './band-magazine';
import { PageSectionButton } from './button';
import { PageSectionCardElements } from './card-elements';
import { PageSectionCardPicture } from './card-picture';
import { PageSectionCardTitle } from './card-title';
import { PageSectionPhoneRow } from './phone-row';
import { PageSectionSeal } from './seal';

// Whole class strings, so Tailwind sees every one at build time.
const COLUMN_CLASSES: Record<number, string> = {
  1: '',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
};

/**
 * `features_grid` in its magazine look (`look: 'magazine'`), every design: large
 * rounded cards without a frame, each a tint of the store's primary colour, or
 * the page's own ground on a band painted in that tint. The closing card is on
 * ink, with its button across it.
 *
 * `decor` belongs to the usual look and draws nothing here. The rest is what
 * `PageSection/FeaturesGrid` hands on, its buttons already read.
 */
@Component({
  selector: 'app-page-section-features-grid-magazine',
  imports: [
    NgTemplateOutlet,
    PageSectionBandMagazine,
    PageSectionButton,
    PageSectionCardElements,
    PageSectionCardPicture,
    PageSectionCardTitle,
    PageSectionPhoneRow,
    PageSectionSeal,
    UiAttrs,
    UiIcon,
    UiPageColumns,
    UiPrimitive,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './features-grid-magazine.html',
})
export class PageSectionFeaturesGridMagazine {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly body = input<string>();

  /** The cards, each link already the address it goes to. */
  readonly items = input.required<FeatureItemProps[]>();

  readonly columns = input.required<number>();

  /** Columns of uneven height in place of the grid. */
  readonly uneven = input(false, { transform: booleanAttribute });

  readonly marker = input<FeatureMarker>();
  readonly phoneLayout = input<'row'>();
  readonly prompt = input<{ title: string; text?: string }>();
  readonly surface = input<BandGround>();
  readonly button = input<ButtonElement>();
  readonly promptAction = input<ButtonElement>();

  /** Where the closing card goes, also while its button has no label to draw. */
  readonly promptTo = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly unevenColumnsClass = unevenColumnsClass;
  protected readonly cx = cx;
  protected readonly bandGroundClass = bandGroundClass;
  protected readonly PHONE_ROW_ITEM = PHONE_ROW_ITEM;
  protected readonly Math = Math;
  protected readonly BAND_TEXTS = BAND_TEXTS;
  protected readonly COLUMN_CLASSES = COLUMN_CLASSES;

  protected readonly mark = useBuilderMark();

  protected readonly UPageColumns = UiPageColumns;
}
