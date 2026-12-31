import { Component, computed, input, model, output } from '@angular/core';
import * as z from 'zod';
import { reactiveState, watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { useAuthEmailSchema } from '@app/composables/use-auth-email-schema';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSettings } from '@app/composables/use-store-settings';
import type { WithdrawalSubject } from '@app/composables/use-withdrawal';
import type { PurchaseKind } from '@app/composables/use-withdrawal-information';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './identify.i18n';

/**
 * The shopper names what to withdraw from: an order or a gift card purchase
 * (`kind`), its number and the email it was bought with. A signed-in shopper
 * leaves the email out for a gift card bought with the account, which opens
 * only without one; an account's order is withdrawn from its own page.
 * A store that never sold a gift card asks for an order only
 * (`withdrawalTakesGiftCards`); when that could not be read, both are asked.
 */
@Component({
  selector: 'app-withdrawal-identify',
  imports: [UiButton, UiForm, UiFormField, UiInput, UiRadioGroup],
  host: { 'data-host': '' },
  templateUrl: './identify.html',
})
export class WithdrawalIdentify {
  readonly pending = input.required<boolean>();
  readonly kind = model.required<PurchaseKind>();

  readonly submitted = output<WithdrawalSubject>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Withdrawal/Identify', MESSAGES);
  private readonly userSession = useUserSession();
  protected readonly storeSettings = useStoreSettings();

  protected readonly kinds = computed<{ label: string; value: PurchaseKind }[]>(() => [
    { label: this.i18n.t('kind.order'), value: 'order' },
    { label: this.i18n.t('kind.gift_card'), value: 'gift_card' },
  ]);

  protected readonly isGiftCard = computed(() => this.kind() === 'gift_card');
  protected readonly emailOptional = computed(() => this.isGiftCard() && this.userSession.loggedIn());
  private readonly emailSchema = useAuthEmailSchema();

  protected readonly schema = computed(() =>
    z.object({
      // Written the way the store prints it, with or without the «#».
      number: z
        .string({ error: () => this.i18n.t('validation.required') })
        .trim()
        .regex(/^#?[1-9]\d{0,9}$/, {
          error: () =>
            this.isGiftCard() ? this.i18n.t('purchase_number_invalid') : this.i18n.t('order_number_invalid'),
        })
        .transform((value) => Number(value.replace('#', ''))),
      email: this.emailOptional()
        ? z
            .literal('')
            .transform(() => undefined)
            .or(this.emailSchema)
            .optional()
        : this.emailSchema,
    }),
  );

  protected readonly state = reactiveState<{ number?: string; email?: string }>({
    number: undefined,
    email: undefined,
  });

  protected readonly emailHelp = computed(() => {
    if (!this.isGiftCard()) return this.i18n.t('email_help');
    return this.emailOptional() ? this.i18n.t('purchase_email_help_signed_in') : this.i18n.t('purchase_email_help');
  });

  constructor() {
    useKeepTypedBeforeHydration(this.state);
    // An order's number is no gift card purchase's.
    watch(this.kind, () => {
      this.state.number = undefined;
    });
  }

  protected onSubmit(event: FormSubmitEvent<z.output<ReturnType<typeof this.schema>>>) {
    this.submitted.emit({ kind: this.kind(), number: event.data.number, email: event.data.email });
  }
}
