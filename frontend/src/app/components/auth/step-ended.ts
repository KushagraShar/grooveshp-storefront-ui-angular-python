import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './step-ended.i18n';

/**
 * The step a code page belongs to has ended (allauth answers 409: nothing is
 * pending any more). The way on is the sign-in page, which fills in the
 * address the shopper gave (`useAuthAddress`); for a signed-in shopper
 * verifying an added address (`addingEmail`), their email addresses. Used by
 * every design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
@Component({
  selector: 'app-auth-step-ended',
  imports: [UiAlert],
  host: { 'data-host': '' },
  templateUrl: './step-ended.html',
})
export class AuthStepEnded {
  readonly ended = input.required<boolean>();
  readonly addingEmail = input(false, { transform: booleanAttribute });

  private readonly i18n = useStoreI18n('components/Auth/StepEnded', MESSAGES);
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  protected readonly words = computed(() =>
    this.addingEmail()
      ? {
          title: this.i18n.t('email.title'),
          description: this.i18n.t('email.description'),
          action: this.i18n.t('email.action'),
          to: this.localePath('account-email'),
        }
      : {
          title: this.i18n.t('title'),
          description: this.i18n.t('description'),
          action: this.i18n.t('action'),
          to: this.localePath(this.authLinks.signIn()),
        },
  );
}
