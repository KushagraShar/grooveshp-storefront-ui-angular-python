import { Component, input, model } from '@angular/core';
import { useId } from '@core/id';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { UiOverrides } from '@ui/core/theme';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './marketing-opt-out.i18n';

/**
 * The refusal of the marketing email a store may send to its customers
 * without asking first (Law 3471/2006 art. 11(3)), in every design, beside
 * the field that collects the address: the checkout's and every sign-up
 * form's. Unticked, and ticked means NO: it is neither the newsletter's box
 * nor the cart reminder's, which ask for consent, and it changes neither: its
 * label opens with the refusal, because the next box asks for the opposite.
 * The tick goes with the order or the sign-up (`marketingOptOut`,
 * `marketing_opt_out`); the sign-up forms share it, and only a sign-up through
 * a provider, which leaves the site, keeps it in a cookie meanwhile
 * (`useMarketingOptOut`).
 */
@Component({
  selector: 'app-marketing-opt-out',
  imports: [UiCheckbox, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './marketing-opt-out.html',
})
export class MarketingOptOut {
  readonly modelValue = model.required<boolean>();

  readonly icon = input<string>();
  readonly color = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/MarketingOptOut', MESSAGES);
  protected readonly stillSentId = useId();
}
