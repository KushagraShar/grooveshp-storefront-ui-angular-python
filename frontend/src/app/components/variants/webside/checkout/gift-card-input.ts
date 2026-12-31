import { Component, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { setup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { useGiftCardInput } from '@app/composables/use-gift-card-input';
import type { AppliedGiftCard } from '@app/composables/use-gift-card-input';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './gift-card-input.i18n';

@Component({
  selector: 'app-webside-checkout-gift-card-input',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiInput, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './gift-card-input.html',
})
export class WebsideCheckoutGiftCardInput {
  readonly appliedCards = input<AppliedGiftCard[], AppliedGiftCard[] | undefined>([], {
    transform: orDefault<AppliedGiftCard[]>([]),
  });

  readonly applied = output<AppliedGiftCard>();
  readonly removed = output<string>();

  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Checkout/GiftCardInput', MESSAGES);
    const { $i18n } = useApp();
    const giftCardsEnabled = useStoreFeature('giftCards');
    const { maxCards, cardSchema, formState, submitting, cardError, applyCard } = useGiftCardInput({
      appliedCards: () => this.appliedCards(),
      t,
      onApplied: (card) => this.applied.emit(card),
    });
    const onOpenChange = (open: boolean, card: AppliedGiftCard) => {
      if (!open) this.removed.emit(card.code);
    };
    return {
      t,
      $i18n,
      giftCardsEnabled,
      maxCards,
      cardSchema,
      formState,
      submitting,
      cardError,
      applyCard,
      onOpenChange,
    };
  });
}
