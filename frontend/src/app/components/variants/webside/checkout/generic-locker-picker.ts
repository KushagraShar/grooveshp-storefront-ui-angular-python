import { booleanAttribute, Component, input, model, output } from '@angular/core';
import { countTo } from '@core/collections';
import { inputsOf, setup, useMounted } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTabs } from '@ui/tabs/tabs';
import type { Locker, ShippingCarrier } from '@shared/shipping/interfaces';
import { CheckoutSmartpointMap } from '@app/components/checkout/smartpoint-map';
import { useLockerPicker } from '@app/composables/use-locker-picker';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './generic-locker-picker.i18n';

/**
 * Carrier-agnostic locker picker for any {@link ShippingCarrier} that
 * exposes its catalogue (``fetchAll``): one search box and a "my location"
 * button above a map and a list of the carrier's catalogue. The logic is
 * `useLockerPicker`, shared with every design's copy.
 *
 * The picker never reaches into provider-specific form-state keys;
 * the adapter does that via ``adapter.applyToFormState`` when the
 * shopper picks a row.
 */
@Component({
  selector: 'app-webside-checkout-generic-locker-picker',
  imports: [CheckoutSmartpointMap, UiAlert, UiButton, UiIcon, UiInput, UiModal, UiSkeleton, UiSlot, UiTabs],
  host: { 'data-host': '' },
  templateUrl: './generic-locker-picker.html',
})
export class WebsideCheckoutGenericLockerPicker {
  readonly carrier = input.required<ShippingCarrier>();
  readonly initialPostalCode = input<string>();
  readonly initialCity = input<string>();
  readonly countryCode = input<string>();

  /** The cart's compartment size, for a carrier that sizes its lockers. */
  readonly compartmentSize = input<number | null>();

  /** The quote has not named the size yet: a sizing carrier's picker waits. */
  readonly awaitingSize = input(false, { transform: booleanAttribute });

  /**
   * Carrier-agnostic locker picker for any {@link ShippingCarrier} that
   * exposes its catalogue (``fetchAll``): one search box and a "my location"
   * button above a map and a list of the carrier's catalogue. The logic is
   * `useLockerPicker`, shared with every design's copy.
   *
   * The picker never reaches into provider-specific form-state keys;
   * the adapter does that via ``adapter.applyToFormState`` when the
   * shopper picks a row.
   */
  readonly open = model.required<boolean>();

  readonly selected = output<Locker>();
  readonly closed = output<void>();

  protected readonly countTo = countTo;

  protected readonly mounted = useMounted();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Checkout/GenericLockerPicker', MESSAGES);
    const {
      activeTab,
      tabs,
      query,
      searching,
      placing,
      lockers,
      loading,
      dismissible,
      errorMessage,
      retry,
      results,
      resultsCaption,
      focus,
      here,
      canLocate,
      locating,
      locate,
      locationMessage,
      formatDistance,
    } = useLockerPicker({
      props: inputsOf({
        carrier: this.carrier,
        initialPostalCode: this.initialPostalCode,
        initialCity: this.initialCity,
        countryCode: this.countryCode,
        compartmentSize: this.compartmentSize,
        awaitingSize: this.awaitingSize,
      }),
      open: this.open,
    });
    const selectLocker = (locker: Locker): void => {
      this.selected.emit(locker);
      this.open.set(false);
    };
    const onClose = (): void => {
      this.open.set(false);
      this.closed.emit();
    };
    return {
      t,
      activeTab,
      tabs,
      query,
      searching,
      placing,
      lockers,
      loading,
      dismissible,
      errorMessage,
      retry,
      results,
      resultsCaption,
      focus,
      here,
      canLocate,
      locating,
      locate,
      locationMessage,
      formatDistance,
      selectLocker,
      onClose,
    };
  });
}
