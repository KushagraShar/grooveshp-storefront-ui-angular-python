import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiIcon } from '@ui/icon/icon';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './add-new.i18n';

@Component({
  selector: 'app-webside-address-add-new',
  imports: [UiButton, UiCard, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './add-new.html',
})
export class WebsideAddressAddNew {
  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/variants/webside/Address/AddNew', MESSAGES);
}
