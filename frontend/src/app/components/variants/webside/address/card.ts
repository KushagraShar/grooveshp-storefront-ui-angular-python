import { Component, computed, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiIcon } from '@ui/icon/icon';
import { UiSeparator } from '@ui/separator/separator';
import { useToast } from '@ui/toast/use-toast';
import type { UserAddress } from '@shared/openapi/types.gen';
import { useAddressRemoval } from '@app/composables/use-address-removal';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useText } from '@app/composables/use-text';
import { countryDisplayName } from '@app/utils/country-name';
import { joinStreetNumber } from '@app/utils/street-number';
import { MESSAGES } from './card.i18n';

@Component({
  selector: 'app-webside-address-card',
  imports: [UiAlert, UiBadge, UiButton, UiCard, UiIcon, UiSeparator],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class WebsideAddressCard {
  readonly address = input.required<UserAddress>();

  readonly addressDelete = output<number>();

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/variants/webside/Address/Card', MESSAGES);
    const toast = useToast();
    const { contentShorten } = useText();
    const localePath = useLocalePath();
    const { removing: isDeleting, remove } = useAddressRemoval({
      address: () => this.address(),
      messages: () => ({ deleted: t('success'), deleteError: t('error') }),
      onDeleted: () => this.addressDelete.emit(this.address().id),
    });
    // Webside offers the button on the main address too, and says why it
    // does nothing there.
    const submit = async () => {
      if ((await remove()) === 'main') {
        toast.add({ title: t('cant_delete_main'), color: 'error' });
      }
    };
    const addressDetails = computed(() => {
      const details = [];

      if (this.address().firstName || this.address().lastName) {
        details.push({
          icon: 'i-heroicons-user',
          text: `${this.address().firstName} ${this.address().lastName}`,
        });
      }

      const street = joinStreetNumber(this.address().street, this.address().streetNumber);
      if (street) {
        details.push({
          icon: 'i-heroicons-map-pin',
          text: [street, this.address().addressLine2].filter(Boolean).join(', '),
        });
      }

      if (this.address().city || this.address().zipcode) {
        details.push({
          icon: 'i-heroicons-building-office-2',
          text: `${this.address().city} ${this.address().zipcode}`,
        });
      }

      if (this.address().country || this.address().region) {
        details.push({
          icon: 'i-heroicons-globe-alt',
          text: [countryDisplayName(this.address().country ?? '', locale()), this.address().region]
            .filter(Boolean)
            .join(' '),
        });
      }

      if (this.address().phone) {
        details.push({
          icon: 'i-heroicons-phone',
          text: this.address().phone,
        });
      }

      return details;
    });
    return { t, contentShorten, localePath, isDeleting, submit, addressDetails };
  });
}
