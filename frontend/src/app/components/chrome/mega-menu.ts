import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import type { CategoryMenuEntry } from '@app/composables/use-category-menu';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './mega-menu.i18n';

/**
 * The Shop dropdown's panel: the catalogue's roots as columns, each
 * with its children, and the listing's shortcuts underneath.
 *
 * Rendered by the header's `ui-navigation-menu` as the Shop item's content
 * slot, so it opens and closes with the menu's own hover, focus and
 * keyboard handling — this component only lays out what it is given.
 *
 * The shortcuts are listing views that exist: newest first and most
 * viewed are sorts the catalogue offers (`sort=-createdAt`,
 * `sort=-viewCount`), and the offers page is linked only for a store
 * that runs promotions.
 */
@Component({
  selector: 'app-chrome-mega-menu',
  imports: [UiButton, UiContainer, UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './mega-menu.html',
})
export class ChromeMegaMenu {
  readonly categories = input.required<CategoryMenuEntry[]>();
  readonly offersEnabled = input.required<boolean>();

  protected readonly pathLocation = pathLocation;

  protected readonly i18n = useStoreI18n('components/Chrome/MegaMenu', MESSAGES);
  protected readonly localePath = useLocalePath();
}
