import { clearIdentity, setIdentity } from '@core/log';
import { defineGuard } from '@core/routing/navigation';
import { useUserSession } from '@core/session';

/** Every log line of a signed-in shopper's browser names them by their number. */
export default defineGuard(() => {
  const { user } = useUserSession();
  if (user()) {
    setIdentity({ userId: String(user()!.id) });
  } else {
    clearIdentity();
  }
});
