import { Component, computed, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import type { FavouriteId } from '@shared/constants/index';
import { AccountLoginFormModal } from '@app/components/account/login/form-modal';
import { useProductFavouriteToggle } from '@app/composables/use-product-favourite-toggle';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './add-to-favourite.i18n';

@Component({
  selector: 'app-button-product-add-to-favourite',
  imports: [AccountLoginFormModal, UiButton],
  host: { 'data-host': '' },
  templateUrl: './add-to-favourite.html',
})
export class ButtonProductAddToFavourite {
  readonly productId = input.required<number>();

  /** Names the heart, so a list of them tells its products apart. */
  readonly productName = input.required<string>();

  readonly userId = input<number | null>();

  /** The store's `getFavouriteIdByProductId`: none, the favourite's id, or that there is one (`FAVOURITE_ID_UNKNOWN`). */
  readonly favouriteId = input<FavouriteId | null, FavouriteId | null | undefined>(null, {
    transform: orDefault<FavouriteId | null>(null),
  });

  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('md', {
    transform: orDefault<ButtonOptions['size']>('md'),
  });

  /** The product page draws it `outline` and `square`, beside its other buttons. */
  readonly variant = input<ButtonOptions['variant'], ButtonOptions['variant'] | undefined>('subtle', {
    transform: orDefault<ButtonOptions['variant']>('subtle'),
  });

  readonly square = input<boolean>();

  readonly favouriteDelete = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly vm = setup(() => {
    // One gate here covers every call site (product cards, detail page,
    // favourites lists).
    const favouritesEnabled = useStoreFeature('favourites');
    const { t } = useStoreI18n('components/Button/Product/AddToFavourite', MESSAGES);
    // What the heart draws comes from the toggle, which holds it at the
    // guest's until mount (the server's render); `props.favouriteId` is the
    // store's state, for the click.
    const {
      isLoading,
      drawnFavouriteId,
      toggle: toggleFavourite,
      signInOpen,
    } = useProductFavouriteToggle({
      productId: () => this.productId(),
      userId: () => this.userId(),
      favouriteId: () => this.favouriteId(),
      t,
      onDeleted: () => this.favouriteDelete.emit(),
    });
    // A toggle button (WAI-ARIA): ONE name, the product's, whatever its state,
    // and the state in `aria-pressed`. A name that changed with the state was
    // announced twice ("remove from favourites, pressed"). The tooltip says
    // what a click does.
    const name = computed(() => t('name', { name: this.productName() }));
    const action = computed(() => (drawnFavouriteId() ? t('remove') : t('add')));
    return { favouritesEnabled, isLoading, drawnFavouriteId, toggleFavourite, signInOpen, name, action };
  });
}
