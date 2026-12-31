import { Component, model } from '@angular/core';
import { UiSlot } from '@ui/core/slot';
import { UiModal } from '@ui/modal/modal';
import { useCloseOnSignIn } from '@app/composables/use-close-on-sign-in';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DIALOG_UI } from '@app/utils/dialog';
import { AccountLoginForm } from './form';
import { MESSAGES } from './form-modal.i18n';

/**
 * Guests can sign in here to comment, like a post or save a product to
 * favourites. The dialog uses the sign-in page’s form and closes itself
 * once the session arrives.
 */
@Component({
  selector: 'app-account-login-form-modal',
  imports: [AccountLoginForm, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './form-modal.html',
})
export class AccountLoginFormModal {
  readonly modelValue = model<boolean>(false);

  protected readonly DIALOG_UI = DIALOG_UI;

  protected readonly i18n = useStoreI18n('components/Account/Login/FormModal', MESSAGES);

  constructor() {
    useCloseOnSignIn(this.modelValue);
  }
}
