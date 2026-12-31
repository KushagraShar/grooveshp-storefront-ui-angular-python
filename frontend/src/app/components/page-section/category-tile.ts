import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiLink } from '@ui/link/link';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import type { CategoryMenuEntry } from '@app/composables/use-category-menu';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './category-tile.i18n';

/**
 * One category in the categories band.
 *
 * The category's photograph on a square sunken tile, its name under
 * it. A single link, so the whole card is the target rather than the
 * words inside it, and the category's product count beside the name.
 */
@Component({
  selector: 'app-page-section-category-tile',
  imports: [ImgWithFallback, UiLink],
  host: { 'data-host': '' },
  templateUrl: './category-tile.html',
})
export class PageSectionCategoryTile {
  readonly category = input.required<CategoryMenuEntry>();

  protected readonly pathLocation = pathLocation;

  protected readonly i18n = useStoreI18n('components/PageSection/CategoryTile', MESSAGES);
  protected readonly localePath = useLocalePath();
}
