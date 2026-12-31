import { Component, input } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import type { ClassValue } from '@ui/core/tv';
import { useReferralInvitation } from '@app/composables/use-referral';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './referral-note.i18n';

/**
 * The line on the sign-up page, in every design, of a shopper who arrived with
 * a friend's invitation: it applies, and what it gives them
 * (`useReferralInvitation`).
 */
@Component({
  selector: 'app-account-signup-referral-note',
  imports: [UiAlert],
  host: { 'data-host': '' },
  template: `
    @if (invitation()) {
      <ui-alert
        color="success"
        variant="soft"
        icon="i-lucide-user-plus"
        [description]="i18n.t('friend_points', { points: i18n.n(invitation()!.friendPoints) })"
        [rootClass]="rootClass()"
      />
    }
  `,
})
export class AccountSignupReferralNote {
  readonly rootClass = input<ClassValue>();

  protected readonly i18n = useStoreI18n('components/Account/Signup/ReferralNote', MESSAGES);
  protected readonly invitation = useReferralInvitation();
}
