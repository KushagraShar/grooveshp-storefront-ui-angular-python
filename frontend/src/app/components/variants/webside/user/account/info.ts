import { Component, input, signal } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { useToast } from '@ui/toast/use-toast';
import type { UserDetails } from '@shared/openapi/types.gen';
import { Anchor } from '@app/components/anchor';
import { UserAvatar } from '@app/components/user/avatar';
import { useChangeUsername } from '@app/composables/use-change-username';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './info.i18n';

@Component({
  selector: 'app-webside-user-account-info',
  imports: [Anchor, UiButton, UiIcon, UiInput, UiSlot, UserAvatar],
  host: { 'data-host': '' },
  templateUrl: './info.html',
})
export class WebsideUserAccountInfo {
  readonly account = input.required<UserDetails>();
  readonly ordersCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly productFavouritesCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly productReviewsCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const toast = useToast();
    const { t } = useStoreI18n('components/variants/webside/User/Account/Info', MESSAGES);
    const { changeUsername } = useChangeUsername();
    const { session } = useUserSession();
    const userNameEditing = signal(false);
    const username = signal(this.account().username || this.account().email || '');
    const onEditUserName = async () => {
      if (userNameEditing()) {
        await changeUserName();
      }
      userNameEditing.set(!userNameEditing());
    };
    const changeUserName = async () => {
      if (!username()) {
        toast.add({
          title: t('username.empty'),
          color: 'error',
        });
        return;
      }

      const response = await changeUsername(this.account().id, username(), t('unknown.error'));
      if (!response) return;

      toast.add({
        title: response.detail || t('success.title'),
        color: 'success',
      });

      session.update((known) => (known?.user ? { ...known, user: { ...known.user, username: username() } } : known));
    };
    return { t, userNameEditing, username, onEditUserName };
  });
}
