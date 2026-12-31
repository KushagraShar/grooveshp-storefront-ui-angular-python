import { Component, computed, input, output } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './email-taken.i18n';

/**
 * The code was right, but the address is another account's (allauth's
 * `email_taken`), so it cannot be used: the way on is another address, at
 * `to`, or through the page's own change form (`change`). Used by every
 * design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
@Component({
  selector: 'app-auth-email-taken',
  imports: [UiAlert],
  host: { 'data-host': '' },
  templateUrl: './email-taken.html',
})
export class AuthEmailTaken {
  readonly taken = input.required<boolean>();
  readonly to = input<string>();

  readonly changed = output<void>();

  protected readonly i18n = useStoreI18n('components/Auth/EmailTaken', MESSAGES);

  protected readonly action = computed(() => ({
    label: this.i18n.t('action'),
    to: this.to(),
    onClick: this.to() ? undefined : () => this.changed.emit(),
  }));
}
