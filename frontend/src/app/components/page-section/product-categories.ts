import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiCarousel } from '@ui/carousel/carousel';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { ProductCategory } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { categoryMenuEntry } from '@app/utils/category-tree';
import { PageSectionBand } from './band';
import { PageSectionCategoryTile } from './category-tile';
import { MESSAGES } from './product-categories.i18n';

/**
 * Up to six tiles in a row on a desk, as the design sets them — and
 * fewer when there are fewer, so four categories fill the row instead
 * of leaving two empty columns. Literal classes so Tailwind sees them.
 */
const DESK_COLUMNS = [
  'lg:grid-cols-1',
  'lg:grid-cols-2',
  'lg:grid-cols-3',
  'lg:grid-cols-4',
  'lg:grid-cols-5',
  'lg:grid-cols-6',
] as const;

/**
 * The way into the catalogue: the store's categories as square photo
 * tiles in a grid (with `layout` left out) or a swipeable rail.
 *
 * The categories arrive read (`categories`, a data setting the page
 * route resolved: the main categories, or the children of one the
 * operator chose, up to the size they set). A catalogue hung under ONE
 * root offers no choice at its top level, so the read draws that root's
 * children instead (`backend/app/builder/data_loaders.py`).
 *
 * Renders NOTHING when there are none. A section on a fresh store's
 * homepage must be absent, not an empty card or a row of placeholders.
 */
@Component({
  selector: 'app-page-section-product-categories',
  imports: [PageSectionBand, PageSectionCategoryTile, UiCarousel, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './product-categories.html',
})
export class PageSectionProductCategories {
  readonly heading = input<string>();
  readonly layout = input<'slider'>();
  readonly surface = input<'default' | 'muted'>();

  /** The "see all" `button` part (`static`); hidden, none. */
  readonly seeAllButton = input<ButtonElementProps>();

  /** What the band lists: the categories, and the rule they came from. */
  readonly categories = input.required<ResolvedQuery<ProductCategory, DataDescriptor<'category'>>>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly Math = Math;
  protected readonly cx = cx;
  protected readonly BAND_TEXTS = BAND_TEXTS;
  protected readonly DESK_COLUMNS = DESK_COLUMNS;

  private readonly i18n = useStoreI18n('components/PageSection/ProductCategories', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly buttonElement = useButtonElement();

  /** "See all", the `seeAllButton` part: left empty, all products. */
  protected readonly seeAll = computed(() =>
    this.buttonElement(this.seeAllButton(), bandButtonLook(this.surface()), {
      label: this.i18n.t('all_products'),
      to: this.localePath('products'),
    }),
  );

  protected readonly entries = computed(() =>
    this.categories().items.map((category) => categoryMenuEntry(category, this.i18n.locale())),
  );
  protected readonly label = computed(() => this.heading() || this.i18n.t('heading'));
}
