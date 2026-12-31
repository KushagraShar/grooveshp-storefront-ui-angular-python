import { booleanAttribute, Component, input, model } from '@angular/core';
import { useI18n } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { useAcsAddressSuggestion } from '@app/composables/use-acs-address-suggestion';
import type { CheckoutFormState } from '@app/utils/checkout-form';

/**
 * "Did you mean ..." chip under the checkout address grid.
 *
 * Watches the four address fields (street, streetNumber, zipcode,
 * city) — once all four are populated we debounce-call ACS's
 * ``ACS_Address_Validation`` endpoint via our own API.  When ACS
 * returns a different-but-cleaner spelling we show a soft suggestion
 * the shopper can click to apply.
 *
 * UX rules:
 *   • Failures are silent.  ACS being down or unconfigured must
 *     never scare the shopper into thinking their address is wrong.
 *   • The suggestion is only shown when something *meaningful*
 *     differs from what they typed (street, number, or zip).  An
 *     identical match would be noise.
 *   • The chip appears below the address grid, so a watcher inside
 *     the form's natural reading flow doesn't break tab-order.
 */
@Component({
  selector: 'app-webside-checkout-acs-address-suggestion',
  imports: [UiAlert, UiButton, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './acs-address-suggestion.html',
})
export class WebsideCheckoutAcsAddressSuggestion {
  /**
   * Master switch — set to false to suppress validation entirely
   * (for example outside Greece, or when ACS is the disabled
   * provider).  Defaults true so callers that don't bother to pass
   * the flag still get the experience.
   */
  readonly enabled = input(false, { transform: booleanAttribute });

  /**
   * "Did you mean ..." chip under the checkout address grid.
   *
   * Watches the four address fields (street, streetNumber, zipcode,
   * city) — once all four are populated we debounce-call ACS's
   * ``ACS_Address_Validation`` endpoint via our own API.  When ACS
   * returns a different-but-cleaner spelling we show a soft suggestion
   * the shopper can click to apply.
   *
   * UX rules:
   *   • Failures are silent.  ACS being down or unconfigured must
   *     never scare the shopper into thinking their address is wrong.
   *   • The suggestion is only shown when something *meaningful*
   *     differs from what they typed (street, number, or zip).  An
   *     identical match would be noise.
   *   • The chip appears below the address grid, so a watcher inside
   *     the form's natural reading flow doesn't break tab-order.
   */
  readonly formState = model.required<CheckoutFormState>();

  protected readonly vm = setup(() => {
    const { t } = useI18n();
    const { isLoading, hasSuggestion, suggestionLine, isAllFilled, applySuggestion } = useAcsAddressSuggestion({
      formState: this.formState,
      enabled: () => this.enabled(),
    });
    return { t, isLoading, hasSuggestion, suggestionLine, isAllFilled, applySuggestion };
  });
}
