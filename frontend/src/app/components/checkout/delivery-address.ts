import { Component, computed, input, model } from '@angular/core';
import { useId } from '@core/id';
import { useUserSession } from '@core/session';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiSeparator } from '@ui/separator/separator';
import type { Country } from '@shared/openapi/types.gen';
import { FormStreetInput } from '@app/components/form/street-input';
import { RegionPicker } from '@app/components/region-picker';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { CheckoutAcsAddressSuggestion } from './acs-address-suggestion';
import { MESSAGES } from './delivery-address.i18n';

/**
 * The address a home delivery goes to, on the delivery step: a pickup
 * order is delivered to the point and asks none of it. The country is
 * the details step's; the region, the street and the postcode are here,
 * since only a home delivery is priced and sent with them.
 */
@Component({
  selector: 'app-checkout-delivery-address',
  imports: [CheckoutAcsAddressSuggestion, FormStreetInput, RegionPicker, UiCheckbox, UiFormField, UiInput, UiSeparator],
  host: { 'data-host': '' },
  templateUrl: './delivery-address.html',
})
export class CheckoutDeliveryAddress {
  readonly regionOptions = input.required<Array<{ label: string; value: string }>>();

  /** Asks for the regions again; set only while they could not be read. */
  readonly retryRegions = input<() => Promise<void>>();

  /** The selected country's ``postalCodeExample``, the postcode placeholder. */
  readonly postcodeExample = input<string>();

  /** The ``Country`` row of ``formState.country``: whether a region applies. */
  readonly selectedCountry = input<Country | null>();

  /**
   * Whether this tenant actually has an ACS contract — i.e. whether
   * ``/api/v1/shipping/options`` returned an ``acs`` row. Without it
   * the address-validation proxy can only answer 503.
   */
  readonly acsEnabled = input.required<boolean>();

  /** ``saved``: the address came from the shopper's address book. */
  readonly mode = input<'saved' | 'new'>();

  readonly formState = model.required<CheckoutFormState>();

  protected readonly i18n = useStoreI18n('components/Checkout/DeliveryAddress', MESSAGES);
  private readonly userSession = useUserSession();
  protected readonly headingId = useId();

  // "Save to my address book" only makes sense for authenticated users
  // who are typing a fresh address — guests can't own addresses and
  // shoppers in ``saved`` mode already have this one stored.
  protected readonly canOfferSave = computed(() => this.userSession.loggedIn() && this.mode() !== 'saved');
}
