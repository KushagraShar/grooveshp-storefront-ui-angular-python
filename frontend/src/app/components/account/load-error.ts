import { Component, input, output } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './load-error.i18n';

/**
 * An account list that could not load, said as that and not as an empty
 * list: a shopper with orders must never read "no orders yet" because a
 * request failed. Offers to try again.
 */
@Component({
  selector: 'app-account-load-error',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './load-error.html',
})
export class AccountLoadError {
  readonly message = input.required<string>();

  readonly retry = output<void>();

  protected readonly i18n = useStoreI18n('components/Account/LoadError', MESSAGES);
}
