import { Component, computed } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiFieldGroup } from '@ui/field-group/field-group';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useReferral } from '@app/composables/use-referral';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './referral.i18n';

/**
 * Webside's "invite a friend" card on the loyalty page; what it shows and does
 * is `useReferral`, shared with the default design's.
 */
@Component({
  selector: 'app-webside-loyalty-referral',
  imports: [UiAlert, UiButton, UiCard, UiFieldGroup, UiFormField, UiIcon, UiInput, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './referral.html',
})
export class WebsideLoyaltyReferral {
  protected readonly i18n = useStoreI18n('components/variants/webside/Loyalty/Referral', MESSAGES);
  protected readonly referral = useReferral();

  protected readonly termsValues = computed(() => ({
    referrer: this.i18n.n(this.referral.terms()?.referrerPoints ?? 0),
    friend: this.i18n.n(this.referral.terms()?.friendPoints ?? 0),
    max: this.i18n.n(this.referral.terms()?.maxFriends ?? 0),
  }));
}
