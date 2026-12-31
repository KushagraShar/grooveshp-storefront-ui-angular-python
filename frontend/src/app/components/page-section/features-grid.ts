import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPageCard } from '@ui/page-card/page-card';
import { UiPageColumns } from '@ui/page-columns/page-columns';
import type { FeatureMarker } from '@shared/types/builder';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useElementGroup } from '@app/composables/use-element-group';
import { useLinkTo } from '@app/composables/use-link-to';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { readyImage } from '@app/utils/builder-image';
import type { FeatureItemProps } from '@app/utils/feature-item';
import { PHONE_ROW_ITEM } from '@app/utils/phone-row';
import { unevenColumnsClass } from '@app/utils/uneven-columns';
import { PageSectionBand } from './band';
import { PageSectionButton } from './button';
import { PageSectionCardElements } from './card-elements';
import { PageSectionCardPicture } from './card-picture';
import { PageSectionCardTitle } from './card-title';
import { PageSectionFeaturesGridMagazine } from './features-grid-magazine';
import { PageSectionPhoneRow } from './phone-row';
import { PageSectionSeal } from './seal';

// Static class map so Tailwind sees every variant at build time.
const COLUMN_CLASSES: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
};

/**
 * What the store promises, in cells: a title, a line and an icon each, and what
 * else the merchant gave one (a picture, a link, elements of its own).
 *
 * `decor` decides how the cells are drawn:
 * - `framed` — one bordered box divided by rules, for parts of a single
 *   promise rather than a list of separate ones;
 * - `gradient_tiles` — the icon sits on a gradient tile;
 * - `none` — the plain cell.
 *
 * `marker` puts a seal in place of the icon (`PageSection/Seal`), and
 * `phoneLayout: 'row'` runs the cells as a row to swipe on a phone
 * (`PageSection/PhoneRow`). `layout: 'uneven'` packs the cards in columns
 * (`ui-page-columns`), each as tall as what it holds, so `framed`, one box of
 * equal cells, does not apply to it. `look: 'magazine'` draws the same parts as
 * `PageSection/FeaturesGridMagazine`.
 *
 * `prompt` is the cell at the end that answers "what if mine is not one
 * of these?", which is a link rather than a feature: the whole card goes
 * where its `promptButton` part goes.
 *
 * The link to the full list (`seeAllButton`) and the card's button
 * (`promptButton`) are its parts (`useButtonElement`): the band's own
 * button and a text link with an arrow while the merchant chooses neither
 * colour nor style.
 */
@Component({
  selector: 'app-page-section-features-grid',
  imports: [
    NgTemplateOutlet,
    PageSectionBand,
    PageSectionButton,
    PageSectionCardElements,
    PageSectionCardPicture,
    PageSectionCardTitle,
    PageSectionFeaturesGridMagazine,
    PageSectionPhoneRow,
    PageSectionSeal,
    UiDynamic,
    UiPageCard,
    UiPageColumns,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './features-grid.html',
})
export class PageSectionFeaturesGrid {
  /** The operator's section title; `heading` wins when both are set. */
  readonly title = input<string>();

  /** A small line above the heading. */
  readonly eyebrow = input<string>();

  readonly heading = input<string>();

  /** A standfirst under the heading. */
  readonly body = input<string>();

  readonly items = input<FeatureItemProps[]>();
  readonly columns = input<number, number | undefined>(3, { transform: orDefault<number>(3) });
  readonly layout = input<'uneven'>();
  readonly decor = input<'none' | 'gradient_tiles' | 'framed', 'none' | 'gradient_tiles' | 'framed' | undefined>(
    'none',
    { transform: orDefault<'none' | 'gradient_tiles' | 'framed'>('none') },
  );

  /** A seal in place of the icon. */
  readonly marker = input<FeatureMarker>();

  readonly phoneLayout = input<'row'>();
  readonly look = input<'magazine'>();
  readonly prompt = input<{ title: string; text?: string }>();
  readonly surface = input<'default' | 'muted' | 'primary'>();
  readonly seeAllButton = input<ButtonElementProps>();
  readonly promptButton = input<ButtonElementProps>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly unevenColumnsClass = unevenColumnsClass;
  protected readonly cx = cx;
  protected readonly UiPageCard = UiPageCard;
  protected readonly PHONE_ROW_ITEM = PHONE_ROW_ITEM;
  protected readonly readyImage = readyImage;
  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly mark = useBuilderMark();
  private readonly linkTo = useLinkTo();
  private readonly buttonElement = useButtonElement();
  protected readonly drawnElements = useElementGroup();

  protected readonly columnsClass = computed(() => COLUMN_CLASSES[this.columns()!] ?? COLUMN_CLASSES[3]);

  protected readonly uneven = computed(() => this.layout() === 'uneven');
  protected readonly framed = computed(() => this.decor()! === 'framed' && !this.uneven());
  protected readonly row = computed(() => this.phoneLayout() === 'row');

  /** The cards, each link as the address it goes to. */
  protected readonly cards = computed(() =>
    (this.items() ?? []).map((item) => ({ ...item, to: item.to ? this.linkTo(item.to) : undefined })),
  );

  protected readonly button = computed(() =>
    this.buttonElement(this.seeAllButton(), bandButtonLook(this.surface(), this.look())),
  );

  protected readonly promptAction = computed(() =>
    this.buttonElement(
      this.promptButton(),
      this.look() === 'magazine'
        ? { color: 'secondary', variant: 'solid', size: 'xl' }
        : { color: 'neutral', variant: 'link', size: 'md' },
    ),
  );

  /** Where the card goes: its button's link, also while the button has no label to draw. */
  protected readonly promptTo = computed(() =>
    this.promptButton()?.to ? this.linkTo(this.promptButton()!.to!) : undefined,
  );
}
