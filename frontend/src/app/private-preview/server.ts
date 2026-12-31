import { createFetch } from 'ofetch';
import { $fetch } from '@core/http';
import type { $Fetch } from '@core/http';
import { log } from '@core/log';
import { useRequestEvent, useRequestURL } from '@core/request';
import { useUserSession } from '@core/session';
import { BUILDER_CANVAS_CHANNEL } from '@shared/constants/builder-editor';
import { localeFromPath } from '@shared/i18n/locale-from-path';
import { privatePreviewState } from '@shared/utils/private-preview';
import type { PrivatePageKey } from '@shared/utils/private-preview';
import { usePrivatePreviewRefused } from '@app/composables/use-builder-canvas';
import { useFirstScript } from '@app/composables/use-first-script';
import { useAuthStore } from '@app/stores/auth';
import { useCartStore } from '@app/stores/cart';
import { useUserStore } from '@app/stores/user';
import { pageError } from '@app/utils/page-error';
import { guardPrivatePreview } from './guard';
import { privatePreviewFetch } from './requests';
import { privateSamples } from './samples';

/**
 * A private page's preview while the server draws it (`PRIVATE_PAGES`): the
 * guard as the page's first script, and the fetcher the app's own answer through
 * (`app/plugins/api.ts`).
 *
 * Only a render the page cache keeps goes on: that is the first rule, by which
 * the render is handed no cookie. Asked for another way (a POST, a cache rule
 * that went missing) there is no page at all.
 */
export function drawPrivatePreview(key: PrivatePageKey): $Fetch {
  const event = useRequestEvent()!;
  useFirstScript(guardPrivatePreview, BUILDER_CANVAS_CHANNEL);
  // After the guard, which the page that says so carries too.
  if (!event.context.cache) throw pageError({ status: 404 });

  const refused = usePrivatePreviewRefused();
  const fetch = privatePreviewFetch({
    origin: useRequestURL().origin,
    samples: privateSamples(key, localeFromPath(event.path), privatePreviewState(event.path)),
    read: ((path: string, init?: RequestInit) =>
      $fetch.raw(path, { ...init, responseType: 'stream', ignoreResponseError: true, retry: false })) as typeof fetch,
    onRefused: (request) => {
      if (!refused().includes(request)) refused.update((requests) => [...requests, request]);
      log.error({ action: 'private-preview:refused', page: key, request });
    },
  });
  return createFetch({ fetch }) as $Fetch;
}

/** Who the page is drawn for: the stores a visitor's own page has, filled from the samples through their own actions. */
export async function seatSampleVisitor(key: PrivatePageKey): Promise<void> {
  const { session } = useUserSession();
  const { path } = useRequestEvent()!;
  session.set(privateSamples(key, localeFromPath(path), privatePreviewState(path)).session);
  const auth = useAuthStore();
  await Promise.all([
    auth.setupConfig(),
    auth.setupSession(),
    useUserStore().setupAccount(),
    useCartStore().setupCart(),
  ]);
}
