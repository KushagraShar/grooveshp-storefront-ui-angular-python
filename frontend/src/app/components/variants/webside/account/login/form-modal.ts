import { Component, input, model } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiModal } from '@ui/modal/modal';
import { useCloseOnSignIn } from '@app/composables/use-close-on-sign-in';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideAccountLoginForm } from './form';
import { MESSAGES } from './form-modal.i18n';

@Component({
  selector: 'app-webside-account-login-form-modal',
  imports: [UiButton, UiCard, UiModal, UiSlot, WebsideAccountLoginForm],
  host: { 'data-host': '' },
  templateUrl: './form-modal.html',
})
export class WebsideAccountLoginFormModal {
  readonly modelValue = model<boolean>(false);
  readonly rootClass = input<ClassValue>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Login/FormModal', MESSAGES);
  protected readonly device = useDevice();

  constructor() {
    useCloseOnSignIn(this.modelValue);
  }
}
