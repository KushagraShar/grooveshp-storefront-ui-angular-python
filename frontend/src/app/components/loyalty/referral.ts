import { Component, computed } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiFieldGroup } from '@ui/field-group/field-group';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountSection } from '@app/components/account/section';
import { useReferral } from '@app/composables/use-referral';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './referral.i18n';

/**
 * "Invite a friend" on the loyalty page, only while the store pays for
 * referrals: what each side gets, the shopper's code and share link, and what
 * it has earned them (`useReferral`).
 */
@Component({
  selector: 'app-loyalty-referral',
  imports: [AccountLoadError, AccountSection, UiButton, UiFieldGroup, UiFormField, UiInput, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './referral.html',
})
export class LoyaltyReferral {
  protected readonly i18n = useStoreI18n('components/Loyalty/Referral', MESSAGES);
  protected readonly referral = useReferral();

  protected readonly termsValues = computed(() => ({
    referrer: this.i18n.n(this.referral.terms()?.referrerPoints ?? 0),
    friend: this.i18n.n(this.referral.terms()?.friendPoints ?? 0),
    max: this.i18n.n(this.referral.terms()?.maxFriends ?? 0),
  }));
}
