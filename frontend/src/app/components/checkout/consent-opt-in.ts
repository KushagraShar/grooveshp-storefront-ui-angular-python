import { Component, input, model } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import type { ConsentSentence } from '@shared/i18n/consent-sentence';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './consent-opt-in.i18n';

/**
 * A consent box of the checkout, in every design: the newsletter's and the
 * cart reminder's. Unticked until the shopper ticks it, optional, and
 * labelled with the consent sentence Django keeps as the proof, its
 * privacy-policy link opening apart from the checkout. The order is placed
 * whatever it says.
 */
@Component({
  selector: 'app-checkout-consent-opt-in',
  imports: [UiCheckbox, UiLink, UiSlot],
  host: { 'data-host': '' },
  template: `
    <ui-checkbox [name]="name()" [(modelValue)]="modelValue">
      <ng-template uiSlot="label"
        >{{ consent().before
        }}<ui-link [to]="localePath('privacy-policy')" target="_blank" rootClass="font-semibold text-accent">{{
          consent().privacy
        }}</ui-link
        >{{ consent().after }} <span class="text-muted">{{ i18n.t('optional') }}</span></ng-template
      >
    </ui-checkbox>
  `,
})
export class CheckoutConsentOptIn {
  readonly consent = input.required<ConsentSentence>();

  /** The box's form name. */
  readonly name = input.required<string>();

  readonly modelValue = model.required<boolean>();

  protected readonly i18n = useStoreI18n('components/Checkout/ConsentOptIn', MESSAGES);
  protected readonly localePath = useLocalePath();
}
