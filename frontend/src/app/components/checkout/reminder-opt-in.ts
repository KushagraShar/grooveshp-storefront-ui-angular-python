import { Component, computed, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { writableComputed } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { cx } from '@ui/core/tv';
import { checkoutReminderConsent } from '@shared/i18n/checkout-reminder-consent';
import { useCheckoutReminder } from '@app/composables/use-checkout-reminder';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useCheckoutReminderStore } from '@app/stores/checkout-reminder';
import { CheckoutConsentOptIn } from './consent-opt-in';

/**
 * The checkout's reminder box, in every design, beside the email field: a
 * guest's consent to be written to about the cart if no order follows.
 * Unticked until the shopper ticks it, and from then on ticked, after a
 * reload too, until they take it back; optional, and there only while the
 * store sends reminders. An account is reminded only once it completed a
 * purchase, whatever it subscribes to, so a signed-in shopper is never asked.
 *
 * The consent is for one address: a change of it unticks the box, and a line
 * under it says that the new one needs a tick of its own.
 */
@Component({
  selector: 'app-checkout-reminder-opt-in',
  imports: [CheckoutConsentOptIn],
  host: { 'data-host': '' },
  template: `
    @if (!userSession.loggedIn() && reminders()) {
      <div (pointerdown.capture)="onPress()" (keydown.capture)="onKey()">
        <app-checkout-consent-opt-in [name]="'checkoutReminder'" [consent]="consent()" [(modelValue)]="wanted" />
        <p role="status" class="text-sm text-toned" [class]="cx({ 'mt-1.5': store.needsNewTick() })">
          {{ store.needsNewTick() ? newTickText() : '' }}
        </p>
      </div>
    }
  `,
})
export class CheckoutReminderOptIn {
  /** The email field's value. */
  readonly email = input.required<string>();

  /** The line that asks for a new tick, in the design's own voice. */
  readonly newTickText = input.required<string>();

  protected readonly cx = cx;

  private readonly i18n = useI18n();
  protected readonly userSession = useUserSession();
  protected readonly store = useCheckoutReminderStore();
  private readonly checkoutReminder = useCheckoutReminder();
  protected readonly reminders = useStorePreference('checkoutReminders');
  protected readonly consent = computed(() => checkoutReminderConsent(this.i18n.locale()));

  // Pressing the box leaves the email field first, and a change of the address
  // unticks the box before the click lands. The click is for the box as it was
  // pressed: on a ticked one it asks to untick, never for a new consent.
  private pressedTicked = false;

  protected readonly wanted = writableComputed({
    get: () => this.store.ticked(),
    set: (value: boolean) => {
      this.checkoutReminder.setTicked(value && !this.pressedTicked, this.email());
      this.pressedTicked = false;
    },
  });

  protected onPress() {
    this.pressedTicked = this.store.ticked();
  }

  // A key acts on the box as it stands, whatever press never became a click.
  protected onKey() {
    this.pressedTicked = false;
  }
}
