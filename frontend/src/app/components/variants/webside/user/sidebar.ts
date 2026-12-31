import { Component, input } from '@angular/core';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import { WebsideLogoutButton } from '@app/components/variants/webside/logout/button';
import { useAccountMenus } from '@app/composables/use-account-menus';

@Component({
  selector: 'app-webside-user-sidebar',
  imports: [UiNavigationMenu, WebsideLogoutButton],
  host: { 'data-host': '' },
  templateUrl: './sidebar.html',
})
export class WebsideUserSidebar {
  readonly mode = input<string, string | undefined>('normal', { transform: orDefault<string>('normal') });

  protected readonly cx = cx;

  protected readonly accountMenus = useAccountMenus();
}
