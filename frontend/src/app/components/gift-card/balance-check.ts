import { Component, signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { lastMoment } from '@shared/utils/shop-day';
import { ShopTime } from '@app/components/shop-time';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { describeApiError } from '@app/utils/api-error';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './balance-check.i18n';

/**
 * "Got a gift card?" — what is left on it, before the shopper spends it.
 *
 * The code is the bearer secret, so Django throttles the check tightly
 * and says why in `detail`; that text is shown as it comes (a 400 for an
 * unknown code, a 429 for too many tries).
 */
@Component({
  selector: 'app-gift-card-balance-check',
  imports: [ShopTime, UiButton, UiForm, UiFormField, UiInput],
  host: { 'data-host': '' },
  templateUrl: './balance-check.html',
})
export class GiftCardBalanceCheck {
  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly lastMoment = lastMoment;

  protected readonly i18n = useStoreI18n('components/GiftCard/BalanceCheck', MESSAGES);

  protected readonly nuxtApp = useApp();

  protected readonly schema = z.object({
    code: z
      .string({ error: this.i18n.t('validation.required') })
      .trim()
      .min(1, { error: this.i18n.t('validation.required') }),
  });

  protected readonly formState = reactiveState({ code: '' });
  protected readonly checking = signal(false);
  protected readonly checkError = signal<string | null>(null);

  protected readonly result = signal<{
    code: string;
    balance: number;
    expiresAt: string | null;
    isRedeemable: boolean;
  } | null>(null);

  constructor() {
    useKeepTypedBeforeHydration(this.formState);
  }

  protected async checkBalance() {
    this.checkError.set(null);
    this.result.set(null);
    this.checking.set(true);
    try {
      const response = await $api<{
        code: string;
        balance: number;
        currency: string;
        expiresAt: string | null;
        isRedeemable: boolean;
      }>('/api/giftcard/check', {
        method: 'POST',
        body: { code: this.formState.code.trim().toUpperCase() },
      });
      this.result.set(response);
    } catch (error) {
      this.checkError.set(describeApiError(error, { fallback: this.i18n.t('errors.failed') }).description);
    } finally {
      this.checking.set(false);
    }
  }
}
