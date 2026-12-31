import { computed } from '@angular/core';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { pageOfQuery } from '@app/utils/page-link';
import { useApi } from './use-api';

/**
 * The blog posts the shopper liked, a page at a time, apart from their
 * drawing (`Storefront/Account/FavouritePosts` and the tenants' own). The
 * page is the route's `?page=`; `ordering` is Django's (`-createdAt`, the
 * latest like first) and a drawing that lets the shopper sort passes a
 * getter, and the list reloads as it changes. Call it where `await` is
 * allowed: the list is read before it returns.
 */
export async function useFavouritePostsPage(options: { pageSize: number; ordering?: MaybeSignal<string> }) {
  const route = useRoute();
  const { user } = useUserSession();

  const page = computed(() => pageOfQuery(route.query));

  const {
    data: posts,
    status,
    error,
    refresh,
  } = await useApi(`/api/user/account/${user()?.id}/liked-blog-posts`, {
    method: 'GET',
    query: { page, pageSize: options.pageSize, ordering: computed(() => toValue(options.ordering) ?? '-createdAt') },
  });

  return { posts, status, error, refresh, page };
}
