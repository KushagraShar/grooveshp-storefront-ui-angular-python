import { signal } from '@angular/core';
import { log } from '@core/log';
import { useRoute, useRouter } from '@core/routing/router';
import type { BuilderSessionInfo } from '@shared/schemas/builder-session';
import { $api } from '@app/utils/api';
import { builderSessionFailure } from '@app/utils/builder-session';
import type { BuilderSessionStatus } from '@app/utils/builder-session';

/**
 * The page builder's staff sign-in, for `/_builder` (browser only).
 *
 * `open()` signs in with the single-use `?ticket=` Django's admin put on the
 * address, or, with none, asks who is already signed in (a reload, a second
 * tab). The ticket leaves the address bar before anything else: it must not
 * outlive its one use in the history, a reload or a `Referer`. The session
 * itself lives in a cookie the server seals and the browser cannot read
 * (`backend/app/builder/session.py`); this holds only who it is.
 */
export function useBuilderSession() {
  const route = useRoute();
  const router = useRouter();

  const status = signal<BuilderSessionStatus>('loading');
  const info = signal<BuilderSessionInfo | undefined>(undefined);

  async function open(): Promise<void> {
    const { ticket, ...query } = route.query;
    try {
      if (typeof ticket === 'string') {
        await router.replace({ query });
        info.set(await $api('/api/builder/session', { method: 'POST', body: { ticket } }));
        status.set('signedIn');
      } else {
        const { session } = await $api('/api/builder/session');
        if (session) {
          info.set(session);
          status.set('signedIn');
        } else {
          info.set(undefined);
          status.set('signedOut');
        }
      }
    } catch (error) {
      status.set(builderSessionFailure(error));
      if (status() === 'error') {
        log.error({ action: 'builder:session', error });
      }
    }
  }

  async function signOut(): Promise<void> {
    try {
      await $api('/api/builder/session', { method: 'DELETE' });
      info.set(undefined);
      status.set('signedOut');
    } catch (error) {
      log.error({ action: 'builder:sign_out', error });
      status.set('error');
    }
  }

  return { status, info, open, signOut };
}
