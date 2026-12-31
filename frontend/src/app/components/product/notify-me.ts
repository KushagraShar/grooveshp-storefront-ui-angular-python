import { Component, computed, input, model } from '@angular/core';
import { useId } from '@core/id';
import { setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { ProductAlertKindEnum } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useProductAlert } from '@app/composables/use-product-alert';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DIALOG_UI } from '@app/utils/dialog';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './notify-me.i18n';

/**
 * "Notify me" — the one dialog for a product's alerts, opened from the
 * product page (its stock line and its "Price-drop alert" button) and
 * from a sold-out product card.
 *
 * The shopper picks the kind when both apply: "Back in stock" while the
 * product is sold out, "Price drops" when the merchant offers price
 * alerts on it. The two are independent subscriptions; Django holds one
 * active alert per kind, sends one email and switches it off.
 *
 * A signed-in shopper's active alert of the chosen kind replaces the
 * form with what is set and a way to turn it off, so they are never
 * asked to subscribe again into a 409. Guests are not looked up — they
 * cannot be identified before they give an email. A guest's alert does
 * not start on submit: Django emails them a link, and the alert is on
 * once they confirm it, so the dialog closes on "check your inbox".
 *
 * The parent mounts this on the first open. The shopper's alerts are read
 * once per page, for every trigger and dialog on it
 * (`useProductActiveAlert`), so opening the dialog asks nothing new.
 */
@Component({
  selector: 'app-product-notify-me',
  imports: [ImgWithFallback, UiAlert, UiBadge, UiButton, UiForm, UiFormField, UiInput, UiModal, UiRadioGroup, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './notify-me.html',
})
export class ProductNotifyMe {
  readonly productId = input.required<number>();
  readonly productName = input.required<string>();
  readonly productImage = input<string | null, string | null | undefined>(null, {
    transform: orDefault<string | null>(null),
  });

  /** Sold out: the restock alert is on offer. */
  readonly soldOut = input.required<boolean>();

  /** The merchant offers price-drop alerts on this product. */
  readonly priceDrop = input.required<boolean>();

  /** The price the shopper pays now; a target must be below it. */
  readonly currentPrice = input<number | null, number | null | undefined>(null, {
    transform: orDefault<number | null>(null),
  });

  readonly open = model.required<boolean>();
  readonly kind = model.required<ProductAlertKindEnum>();

  protected readonly cx = cx;
  protected readonly Number = Number;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly DIALOG_UI = DIALOG_UI;

  protected readonly vm = setup(() => {
    const { t, n } = useStoreI18n('components/Product/NotifyMe', MESSAGES);
    const { loggedIn, user } = useUserSession();
    const kinds = computed(() => [
      ...(this.soldOut() ? [{ value: 'restock' as const, label: t('restock.option') }] : []),
      ...(this.priceDrop() ? [{ value: 'price_drop' as const, label: t('price_drop.option') }] : []),
    ]);
    const { schema, state, submitting, canceling, isPriceDrop, activeAlert, onSubmit, cancelAlert } = useProductAlert({
      productId: () => this.productId(),
      kind: () => this.kind(),
      currentPrice: () => this.currentPrice(),
      t,
      messages: () => ({
        created: { title: t(`${this.kind()}.success`), icon: 'i-lucide-bell-ring' },
        pending: { title: t('pending.title'), description: t('pending.description'), icon: 'i-lucide-mail-check' },
        conflict: { title: t('conflict') },
        cancelled: { title: t('cancel_success') },
        createError: { title: t('error') },
        cancelError: { title: t('cancel_error') },
      }),
      onCreated: () => {
        this.open.set(false);
      },
    });
    // The submit button sits in the dialog's footer, outside the <form>: the
    // `form` attribute ties it to the form, so a click and Enter in a field
    // are one native submit.
    const formId = useId();
    return {
      t,
      n,
      loggedIn,
      user,
      kinds,
      schema,
      state,
      submitting,
      canceling,
      isPriceDrop,
      activeAlert,
      onSubmit,
      cancelAlert,
      formId,
    };
  });
}
