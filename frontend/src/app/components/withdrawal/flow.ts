import { Component, computed, input, model, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { nextRender, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiLink } from '@ui/link/link';
import { ApiErrorAlert } from '@app/components/api-error-alert';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWithdrawal } from '@app/composables/use-withdrawal';
import type { WithdrawalOwner } from '@app/composables/use-withdrawal';
import type { PurchaseKind } from '@app/composables/use-withdrawal-information';
import { WithdrawalConfirm } from './confirm';
import { MESSAGES } from './flow.i18n';
import { WithdrawalIdentify } from './identify';
import { WithdrawalLines } from './lines';
import { WithdrawalStatement } from './statement';

/**
 * The withdrawal function's steps (`useWithdrawal`), for every design: on
 * the withdrawal page the shopper names an order or a gift card purchase
 * first, on an account's order page its owner (`owner`) starts on the lines.
 */
@Component({
  selector: 'app-withdrawal-flow',
  imports: [ApiErrorAlert, UiLink, WithdrawalConfirm, WithdrawalIdentify, WithdrawalLines, WithdrawalStatement],
  host: { 'data-host': '' },
  templateUrl: './flow.html',
})
export class WithdrawalFlow {
  readonly owner = input<WithdrawalOwner>();

  /** Whether a call is in flight: a dialog holding the flow stays open. */
  readonly busy = model<boolean>(false);

  private readonly frameRef = viewChild<ElementRef<HTMLElement>>('frameRef');
  private readonly frame = computed(() => this.frameRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Withdrawal/Flow', MESSAGES);
    const localePath = useLocalePath();
    const customerAccounts = useStoreFeature('customerAccounts');
    const { loggedIn } = useUserSession();
    const { signIn } = useAuthLinks();
    const {
      step,
      subject,
      acknowledgementEmail,
      offer,
      details,
      statement,
      pending,
      error,
      identify,
      review,
      back,
      confirm,
    } = useWithdrawal(this.owner());
    /** What the first step asks about: an order's number and a gift card purchase's are different numbers, so the shopper says which. */
    const kind = signal<PurchaseKind>('order');
    watch(kind, () => {
      // What was refused is no longer asked for.
      error.set(null);
    });
    const stepName = computed(() =>
      step() === 'lines' && kind() === 'gift_card' ? t('step.gift_card') : t(`step.${step()}`),
    );
    watch(pending, (value) => {
      this.busy.set(value);
    });
    watch(step, async () => {
      await nextRender();
      this.frame()?.focus();
    });
    // Django answers one 404 for a wrong email, an unknown number, an account's
    // purchase and a period that is over, so the shopper is also told what to
    // check, and where an account's purchase is withdrawn from, on a store that
    // has accounts. A gift card bought with an account opens only without the
    // email, so its signed-in buyer is told to leave it empty.
    const notFound = computed(() => !this.owner() && error()?.code === 'withdrawal_not_available');
    const showAccountHint = computed(() => notFound() && kind() === 'order' && customerAccounts());
    const showGiftCardHint = computed(() => notFound() && kind() === 'gift_card');
    return {
      t,
      localePath,
      customerAccounts,
      loggedIn,
      signIn,
      step,
      subject,
      acknowledgementEmail,
      offer,
      details,
      statement,
      pending,
      error,
      identify,
      review,
      back,
      confirm,
      kind,
      stepName,
      showAccountHint,
      showGiftCardHint,
    };
  });
}
