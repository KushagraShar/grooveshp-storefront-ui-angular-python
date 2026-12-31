import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { Locker, ShippingCarrier } from '@shared/shipping/interfaces';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { WebsideCheckoutGenericLockerPicker } from './generic-locker-picker';

/**
 * Selected-locker wrapper card for any
 * {@link ShippingCarrier} (every carrier with lockers). Reads
 * the previously-picked locker from ``formState`` (via the
 * adapter's ``readSelectedLocker``), opens the
 * {@link CheckoutGenericLockerPicker} when the shopper clicks
 * Επιλογή / Αλλαγή, and writes back through ``applyToFormState``.
 *
 * No carrier-specific knowledge in here — adding ELTA / Speedex
 * means just shipping a new ``shared/shipping/providers/<code>.ts``
 * adapter; this component renders untouched.
 */
@Component({
  selector: 'app-webside-checkout-selected-generic-locker',
  imports: [UiButton, UiIcon, WebsideCheckoutGenericLockerPicker],
  host: { 'data-host': '' },
  templateUrl: './selected-generic-locker.html',
})
export class WebsideCheckoutSelectedGenericLocker {
  readonly carrier = input.required<ShippingCarrier>();
  readonly initialPostalCode = input<string>();
  readonly initialCity = input<string>();
  readonly countryCode = input<string>();

  /** The cart's compartment size, for a carrier that sizes its lockers. */
  readonly compartmentSize = input<number | null>();

  /** The quote has not named the size yet: a sizing carrier's picker waits. */
  readonly awaitingSize = input(false, { transform: booleanAttribute });

  /**
   * Selected-locker wrapper card for any
   * {@link ShippingCarrier} (every carrier with lockers). Reads
   * the previously-picked locker from ``formState`` (via the
   * adapter's ``readSelectedLocker``), opens the
   * {@link CheckoutGenericLockerPicker} when the shopper clicks
   * Επιλογή / Αλλαγή, and writes back through ``applyToFormState``.
   *
   * No carrier-specific knowledge in here — adding ELTA / Speedex
   * means just shipping a new ``shared/shipping/providers/<code>.ts``
   * adapter; this component renders untouched.
   */
  readonly formState = model.required<CheckoutFormState>();

  // Picker state is exposed as the two-way ``open`` so the parent
  // (StepShipping) can open the modal when the shopper clicks Continue
  // without first picking a locker: a disabled Continue button would give
  // no signal about what is missing.
  readonly open = model<boolean>(false);

  protected readonly i18n = useI18n();

  protected readonly locker = computed<Locker | null>(() => this.carrier().readSelectedLocker(this.formState()));

  protected readonly hasLocker = computed(() => this.locker() !== null);

  protected onSelected(picked: Locker): void {
    this.carrier().applyToFormState(this.formState(), picked);
  }
}
