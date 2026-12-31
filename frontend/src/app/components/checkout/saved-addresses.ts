import { Component, computed, input, output } from '@angular/core';
import { writableComputed } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { UserAddressDetail } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { joinStreetNumber } from '@app/utils/street-number';
import { MESSAGES } from './saved-addresses.i18n';

type Item = {
  value: number;
  label: string;
  isMain: boolean;
  needsUpdate: boolean;
  notServed: boolean;
  disabled: boolean;
  recipient: string;
  street: string;
  city: string;
};

/**
 * The shopper's saved delivery addresses on checkout step 1, as the
 * board draws them: one radio card each (its name, who it is for, street
 * and postcode with city), the picked one in the accent tint, and a
 * "New address" button that switches to typing one by hand.
 *
 * Fully controlled — state lives in ``useCheckoutForm`` so the parent
 * step can show or hide its address fields from the same selection.
 *
 * An address that fails checkout's rules (no region, no phone, a
 * postcode its country rejects) says it needs updating. Picking it keeps
 * its card picked while the step opens its fields to complete.
 *
 * An address the store no longer delivers to at home (its shipping
 * zones, ``shippable: false``) is listed, says so, and cannot be picked.
 */
@Component({
  selector: 'app-checkout-saved-addresses',
  imports: [UiBadge, UiButton, UiRadioGroup, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './saved-addresses.html',
})
export class CheckoutSavedAddresses {
  readonly addresses = input.required<UserAddressDetail[]>();
  readonly selectedId = input.required<number | null>();

  /** Ids of the addresses that fail checkout's rules. */
  readonly needingUpdate = input.required<number[]>();

  /**
   * ``saved``: the picked card stands for the address fields; ``new``:
   * the fields are open, for the picked card's address or a new one.
   */
  readonly mode = input.required<'saved' | 'new'>();

  readonly selected = output<number>();
  readonly new = output<void>();

  protected readonly i18n = useStoreI18n('components/Checkout/SavedAddresses', MESSAGES);

  protected readonly items = computed<Item[]>(() =>
    this.addresses().map((address) => ({
      value: address.id,
      label: address.title,
      isMain: address.isMain ?? false,
      needsUpdate: address.shippable && this.needingUpdate().includes(address.id),
      notServed: !address.shippable,
      disabled: !address.shippable,
      recipient: `${address.firstName} ${address.lastName}`.trim(),
      // The street line, then what it leaves out (apartment, floor, building).
      street: [joinStreetNumber(address.street, address.streetNumber), address.addressLine2].filter(Boolean).join(', '),
      city: [address.zipcode, address.city].filter(Boolean).join(' '),
    })),
  );

  /** The picked address id; nothing is picked while the shopper types a new one. */
  protected readonly modelValue = writableComputed<number | undefined>({
    get: () => this.selectedId() ?? undefined,
    set: (next) => {
      if (typeof next === 'number') this.selected.emit(next);
    },
  });

  protected readonly typingNew = computed(() => this.mode() === 'new' && this.selectedId() === null);
}
