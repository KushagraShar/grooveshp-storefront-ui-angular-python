import { booleanAttribute, Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import { AccountProviderIcon } from '@app/components/account/provider/icon';
import { useSocialProviders } from '@app/composables/use-social-providers';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-account-provider-list',
  imports: [AccountProviderIcon, UiButton, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideAccountProviderList {
  readonly loading = input(false, { transform: booleanAttribute });

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Provider/List', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly socialProviders = useSocialProviders();

  protected readonly providerColor = (provider: string) => {
    switch (provider) {
      case 'facebook':
        return 'info';
      default:
        return 'neutral';
    }
  };
}
