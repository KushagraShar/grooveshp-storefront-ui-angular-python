import { Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { BlogPost } from '@shared/openapi/types.gen';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAreaPaginationPageNumber } from '@app/components/variants/webside/account-area/pagination/page-number';
import { WebsideBlogPostFavouritesList } from '@app/components/variants/webside/blog/post/favourites/list';
import { WebsideOrdering } from '@app/components/variants/webside/ordering';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsideUserAccountFavouritesNavbar } from '@app/components/variants/webside/user/account/favourites/navbar';
import { useFavouritePostsPage } from '@app/composables/use-favourite-posts-page';
import { useOrdering } from '@app/composables/use-ordering';
import { usePagination } from '@app/composables/use-pagination';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { EntityOrdering } from '@app/types/ordering';
import { MESSAGES } from './favourite-posts.i18n';

// Blog favourites are a blog surface: gate them with the rest (every
@Component({
  selector: 'app-webside-storefront-account-favourite-posts',
  imports: [
    UiIcon,
    UiSkeleton,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAreaPaginationPageNumber,
    WebsideBlogPostFavouritesList,
    WebsideOrdering,
    WebsidePageTitle,
    WebsideUserAccountFavouritesNavbar,
  ],
  host: { 'data-host': '' },
  templateUrl: './favourite-posts.html',
})
export class WebsideStorefrontAccountFavouritePosts {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    // blog page carries this), or a tenant with the blog
    // switched off still exposes the route.
    const { t } = useStoreI18n('components/variants/webside/Storefront/Account/FavouritePosts', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const route = useRoute();
    const pageSize = signal(4);
    const ordering = computed(() => route.query.ordering || '-createdAt');
    const entityOrdering = signal<EntityOrdering<any>>([
      {
        value: 'createdAt',
        label: t('ordering.created_at'),
        options: ['ascending', 'descending'],
      },
      {
        value: 'updatedAt',
        label: t('ordering.updated_at'),
        options: ['ascending', 'descending'],
      },
    ]);
    const { posts: favourites, status } = await useFavouritePostsPage({
      pageSize: pageSize(),
      ordering: () => String(ordering()),
    });
    const pagination = computed(() => {
      if (!favourites()?.count) return;
      return usePagination<BlogPost>(favourites()!);
    });
    const orderingOptions = computed(() => {
      return useOrdering<any>(entityOrdering());
    });
    return { t, ordering, favourites, status, pagination, orderingOptions };
  });
}
