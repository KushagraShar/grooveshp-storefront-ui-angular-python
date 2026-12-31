import { booleanAttribute, Component, input, output } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { orDefault } from '@ui/core/theme';
import type { UserAddress } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideAddressCard } from './card';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-address-list',
  imports: [UiBadge, WebsideAddressCard],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideAddressList {
  readonly addresses = input.required<UserAddress[] | null>();
  readonly addressesCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly displayTotal = input(false, { transform: booleanAttribute });

  readonly addressDelete = output<void>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Address/List', MESSAGES);
}
