import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { setup } from '@core/lifecycle';
import { watchEffect } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import type { ProductAlertKindEnum } from '@shared/openapi/types.gen';
import { useProductAlert } from '@app/composables/use-product-alert';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './notify-me.i18n';

@Component({
  selector: 'app-webside-product-notify-me',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiInput, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './notify-me.html',
})
export class WebsideProductNotifyMe {
  readonly productId = input.required<number>();

  /**
   * Which ProductAlert kind this instance subscribes to. ``restock``
   * pings the shopper when stock transitions from 0 → N; ``price_drop``
   * pings them when the product's final price drops to or below their
   * ``target_price`` threshold. The two kinds are independent
   * subscriptions — a shopper can hold both for the same product.
   *
   * Typed against the auto-generated ``ProductAlertKindEnum`` from the
   * OpenAPI schema so the allowed values stay in sync with Django's
   * ``ProductAlertKind`` model enum without a local string-union drift.
   */
  readonly kind = input<ProductAlertKindEnum, ProductAlertKindEnum | undefined>('restock', {
    transform: orDefault<ProductAlertKindEnum>('restock'),
  });

  /**
   * Current product final price. Used to validate the user's
   * target_price (must be below or equal to current price, otherwise
   * the alert would fire immediately). Ignored for restock.
   */
  readonly currentPrice = input<number | null, number | null | undefined>(null, {
    transform: orDefault<number | null>(null),
  });

  /**
   * A product card's trigger: a short label and a bell, the size of the
   * card's add-to-cart button, which the card places through its classes.
   * Set or not, it opens the dialog, and a shopper's active alert is shown
   * and turned off there. Without it (the product page), the trigger is
   * the full sentence across the buy box and an active alert is shown in
   * its place, with the way to turn it off.
   */
  readonly compact = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Product/NotifyMe', MESSAGES);
    const { loggedIn, user } = useUserSession();
    const open = signal(false);
    const {
      schema,
      state,
      submitting,
      canceling,
      isPriceDrop,
      activeAlert: existingAlert,
      onSubmit,
      cancelAlert,
    } = useProductAlert({
      productId: () => this.productId(),
      kind: () => this.kind()!,
      currentPrice: () => this.currentPrice(),
      t,
      messages: () => ({
        created: {
          title: t(`${this.kind()!}.success.title`),
          description: t(`${this.kind()!}.success.description`),
          icon: 'i-heroicons-bell-alert',
        },
        pending: { title: t('pending.title'), description: t('pending.description'), icon: 'i-heroicons-envelope' },
        conflict: {
          title: t('conflict.title'),
          description: t('conflict.description'),
          icon: 'i-heroicons-information-circle',
        },
        cancelled: {
          title: t('cancel_success.title'),
          description: t('cancel_success.description'),
          icon: 'i-heroicons-check-circle',
        },
        createError: { title: t('error.title'), fallback: t('error.description') },
        cancelError: { title: t('cancel_error.title'), fallback: t('cancel_error.description') },
      }),
      onCreated: () => {
        open.set(false);
      },
    });
    // The active alert, in the drawing's words, with the way to turn it off:
    // in place of the trigger on the product page, inside the dialog on a card.
    const activeAlertProps = computed(
      () =>
        existingAlert() && {
          title: t(`${this.kind()!}.active.title`),
          description:
            isPriceDrop() && existingAlert()!.targetPrice != null
              ? t('price_drop.active.description_with_target', { amount: existingAlert()!.targetPrice! })
              : t(`${this.kind()!}.active.description`),
          color: 'success' as const,
          variant: 'subtle' as const,
          icon: 'i-heroicons-bell-alert',
          actions: [
            {
              label: t('active.cancel'),
              color: 'neutral' as const,
              variant: 'outline' as const,
              loading: canceling(),
              disabled: canceling(),
              onClick: cancelAlert,
            },
          ],
        },
    );
    // Pre-fill the email field from the authenticated session so the modal
    // acts as a confirmation ("we'll email you at <x>") rather than an input.
    watchEffect(() => {
      if (loggedIn() && user()?.email && !state.email) {
        state.email = user()!.email;
      }
    });
    return { t, loggedIn, open, schema, state, submitting, isPriceDrop, existingAlert, onSubmit, activeAlertProps };
  });
}
