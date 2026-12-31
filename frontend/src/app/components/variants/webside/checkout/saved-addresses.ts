import { Component, computed, input, output } from '@angular/core';
import { writableComputed } from '@core/reactivity';
import { UiSlot } from '@ui/core/slot';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { UserAddressDetail } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { joinStreetNumber } from '@app/utils/street-number';
import { MESSAGES } from './saved-addresses.i18n';

const NEW_ADDRESS_VALUE = '__new__';

type Item = {
  value: number | typeof NEW_ADDRESS_VALUE;
  label: string;
  description: string;
  isMain?: boolean;
  notServed?: boolean;
  disabled?: boolean;
};

/**
 * Visual picker for the user's saved delivery addresses.
 *
 * Renders each address as a radio "card" via `ui-radio-group`
 * (variant="card"), plus a sentinel card "use a new address" that lets
 * the shopper opt out of their address book and fill the form manually.
 *
 * The component is fully controlled — state lives in ``useCheckoutForm``
 * so the parent Step 1 component can toggle its downstream form
 * sections based on the same selection.
 *
 * An address the store no longer delivers to at home (its shipping
 * zones, ``shippable: false``) is listed, says so, and cannot be picked.
 */
@Component({
  selector: 'app-webside-checkout-saved-addresses',
  imports: [UiRadioGroup, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './saved-addresses.html',
})
export class WebsideCheckoutSavedAddresses {
  readonly addresses = input.required<UserAddressDetail[]>();
  readonly selectedId = input.required<number | null>();

  /** ``saved``: card selected; ``new``: user chose the blank-form card. */
  readonly mode = input.required<'saved' | 'new'>();

  readonly selected = output<number>();
  readonly new = output<void>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/SavedAddresses', MESSAGES);

  protected readonly items = computed<Item[]>(() => {
    const saved: Item[] = this.addresses().map((address) => ({
      value: address.id,
      // Keep ``label`` to just the user-given title — the "Κύρια" marker
      // renders separately through the ``label`` slot so we can theme it
      // in the secondary colour instead of it inheriting the card copy.
      label: address.title,
      description: [
        `${address.firstName} ${address.lastName}`.trim(),
        joinStreetNumber(address.street, address.streetNumber),
        address.addressLine2,
        [address.zipcode, address.city].filter(Boolean).join(' '),
      ]
        .filter(Boolean)
        .join(' · '),
      isMain: address.isMain ?? false,
      notServed: !address.shippable,
      disabled: !address.shippable,
    }));
    saved.push({
      value: NEW_ADDRESS_VALUE,
      label: this.i18n.t('new_address.label'),
      description: this.i18n.t('new_address.description'),
    });
    return saved;
  });

  /**
   * The radio group's value: the currently-selected address id, or the
   * NEW_ADDRESS_VALUE sentinel when the shopper chose to type fresh info.
   */
  protected readonly modelValue = writableComputed<number | typeof NEW_ADDRESS_VALUE>({
    get: () => (this.mode() === 'new' ? NEW_ADDRESS_VALUE : (this.selectedId() ?? NEW_ADDRESS_VALUE)),
    set: (next) => {
      if (next === NEW_ADDRESS_VALUE) {
        this.new.emit();
      } else if (typeof next === 'number') {
        this.selected.emit(next);
      }
    },
  });
}
