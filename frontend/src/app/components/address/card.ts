import { Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { log } from '@core/log';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { useToast } from '@ui/toast/use-toast';
import type { UserAddress } from '@shared/openapi/types.gen';
import { useAddressRemoval } from '@app/composables/use-address-removal';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { countryDisplayName } from '@app/utils/country-name';
import { joinStreetNumber } from '@app/utils/street-number';
import { MESSAGES } from './card.i18n';

/**
 * One saved address, as the boards draw it: its label and the default
 * pill, the address itself, then Edit, "Set as default" and delete.
 *
 * The default address is the one checkout fills in, so it cannot be
 * deleted (Django refuses): another address has to become the default
 * first, which is why it offers no delete. Both changes are made here
 * and announced with `changed`, so the list can reload.
 */
@Component({
  selector: 'app-address-card',
  imports: [UiAlert, UiBadge, UiButton],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class AddressCard {
  readonly address = input.required<UserAddress>();

  readonly changed = output<void>();

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Address/Card', MESSAGES);
    const toast = useToast();
    const { notify } = useApiError();
    const { removing, remove } = useAddressRemoval({
      address: () => this.address(),
      messages: () => ({ deleted: t('deleted'), deleteError: t('delete_error') }),
      onDeleted: () => this.changed.emit(),
    });
    const settingDefault = signal(false);
    const busy = computed(() => (removing() ? 'delete' : settingDefault() ? 'default' : null));
    const localePath = useLocalePath();
    const countryName = computed(() => countryDisplayName(this.address().country ?? '', locale()));
    const lines = computed(() => {
      const address = this.address();
      return [
        `${address.firstName} ${address.lastName}`.trim(),
        joinStreetNumber(address.street, address.streetNumber),
        address.addressLine2,
        [`${address.zipcode} ${address.city}`.trim(), countryName()].filter(Boolean).join(', '),
        address.phone,
      ].filter(Boolean);
    });
    const makeDefault = async () => {
      settingDefault.set(true);
      try {
        await $api(`/api/user/addresses/${this.address().id}/set-main`, { method: 'POST' });
        toast.add({ title: t('default_set'), color: 'success' });
        this.changed.emit();
      } catch (error) {
        log.error({ action: 'address:set-main', error });
        notify('address:set-main', error, { title: t('default_error') });
      } finally {
        settingDefault.set(false);
      }
    };
    return { t, remove, busy, localePath, lines, makeDefault };
  });
}
