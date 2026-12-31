import { Component } from '@angular/core';
import { UiSlot } from '@ui/core/slot';
import { Anchor } from '@app/components/anchor';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './navbar.i18n';

@Component({
  selector: 'app-webside-user-account-favourites-navbar',
  imports: [Anchor, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './navbar.html',
})
export class WebsideUserAccountFavouritesNavbar {
  protected readonly i18n = useStoreI18n('components/variants/webside/User/Account/Favourites/Navbar', MESSAGES);
}
