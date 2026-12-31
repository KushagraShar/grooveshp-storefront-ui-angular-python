import { Component, computed, input, output } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { setup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiInput } from '@ui/input/input';
import { UiTextarea } from '@ui/textarea/textarea';
import { ShopTime } from '@app/components/shop-time';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { WithdrawalDetails, WithdrawalOffer } from '@app/composables/use-withdrawal';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './lines.i18n';

/**
 * Step one of the statement: what is withdrawn (an order's lines; a gift card
 * is withdrawn from whole), by whom, and, if the shopper wants to say, why. A
 * reason is never required.
 */
@Component({
  selector: 'app-withdrawal-lines',
  imports: [
    ShopTime,
    TranslatedText,
    UiAlert,
    UiButton,
    UiCheckbox,
    UiForm,
    UiFormField,
    UiInput,
    UiInputNumber,
    UiSlot,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './lines.html',
})
export class WithdrawalLines {
  readonly offer = input.required<WithdrawalOffer>();

  /** What was written before going back, or before the lines were read again. */
  readonly initial = input.required<WithdrawalDetails | null>();

  readonly review = output<WithdrawalDetails>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly vm = setup(() => {
    const i18n = useStoreI18n('components/Withdrawal/Lines', MESSAGES);
    const { t, locale } = i18n;
    const { $i18n } = useApp();
    const offered = this.offer();
    const openLines = 'lines' in offered ? offered.lines : [];
    const refund = computed(() => {
      const offer = this.offer();
      return 'refundAmount' in offer ? offer.refundAmount : null;
    });
    const state = reactiveState({
      lines: openLines.map((line) => {
        const written = this.initial()?.lines.find((chosen) => chosen.item === line.item);
        return {
          item: line.item,
          name: line.name,
          max: line.quantity,
          selected: written !== undefined,
          quantity: Math.min(written?.quantity ?? line.quantity, line.quantity) as number | undefined,
        };
      }),
      fullName: this.initial()?.fullName ?? '',
      reason: this.initial()?.reason ?? '',
    });
    const schema = z.object({
      lines: z
        .array(
          z.object({
            item: z.number(),
            name: z.string(),
            max: z.number(),
            selected: z.boolean(),
            quantity: z.number().optional(),
          }),
        )
        .superRefine((lines, context) => {
          if (lines.length && !lines.some((line) => line.selected)) {
            context.addIssue({ code: 'custom', message: t('choose_item') });
          }
          lines.forEach((line, index) => {
            if (line.selected && !(line.quantity !== undefined && line.quantity >= 1 && line.quantity <= line.max)) {
              context.addIssue({
                code: 'custom',
                path: [index, 'quantity'],
                message: t('quantity_range', { max: line.max }),
              });
            }
          });
        }),
      fullName: z
        .string()
        .trim()
        .min(1, { error: () => t('validation.required') })
        .max(255, { error: () => t('validation.max', { max: 255 }) }),
      reason: z
        .string()
        .trim()
        .max(1000, { error: () => t('validation.max', { max: 1000 }) }),
    });
    const onSubmit = (event: FormSubmitEvent<z.output<typeof schema>>) => {
      this.review.emit({
        fullName: event.data.fullName,
        reason: event.data.reason,
        lines: event.data.lines
          .filter((line) => line.selected)
          .map((line) => ({ item: line.item, name: line.name, quantity: line.quantity! })),
      });
    };
    return { i18n, t, locale, $i18n, refund, state, schema, onSubmit };
  });
}
