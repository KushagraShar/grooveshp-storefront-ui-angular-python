import { Component, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { UiPageFeature } from '@ui/page-feature/page-feature';
import { UiPageGrid } from '@ui/page-grid/page-grid';
import { useFollowsBand } from '@app/composables/use-band-flow';
import { useStoreAssurances } from '@app/composables/use-store-assurances';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { MESSAGES } from './store-assurances.i18n';

/**
 * One row on a desk, as many columns as there are promises, so three fill
 * the row instead of leaving a gap. Literal classes so Tailwind sees them.
 */
const DESK_COLUMNS = ['lg:grid-cols-1', 'lg:grid-cols-2', 'lg:grid-cols-3', 'lg:grid-cols-4'] as const;

/**
 * The store's shopping promises as a band: delivery, free shipping, returns
 * and the ways to pay, each from data the store already publishes
 * (`useStoreAssurances`, which reads the facts the product page's assurances
 * read). A promise the store has not made is left out, and the band draws
 * nothing when none is left, so a store with no shipping data gets no empty
 * strip.
 *
 * `layout: 'card'` draws the promises on one raised card instead, risen 36px
 * over the bottom edge of the band above it on a desk (the hero it follows),
 * each promise a column with its icon beside the words; on a phone a
 * two-by-two grid of small bordered cards, the icon over the words. It has no
 * heading row: the card is the whole section.
 *
 * Without a heading the list still has a name, so a screen reader announces
 * what the four lines are.
 */
@Component({
  selector: 'app-page-section-store-assurances',
  imports: [LinkTo, PageSectionBand, UiAttrs, UiContainer, UiIcon, UiPageFeature, UiPageGrid, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './store-assurances.html',
})
export class PageSectionStoreAssurances {
  readonly heading = input<string>();
  readonly surface = input<'default' | 'muted', 'default' | 'muted' | undefined>('default', {
    transform: orDefault<'default' | 'muted'>('default'),
  });
  readonly layout = input<'card'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly Math = Math;
  protected readonly BAND_TEXTS = BAND_TEXTS;
  protected readonly DESK_COLUMNS = DESK_COLUMNS;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/PageSection/StoreAssurances', MESSAGES);
    const { rows } = await useStoreAssurances();
    /** The card rises 36px over a band right above it (`useFollowsBand`), never over a framed section or the header. */
    const followsBand = scope(() => useFollowsBand());
    return { t, rows, followsBand };
  });
}
