import { Component, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AccountFavouritesTabs } from '@app/components/account/favourites-tabs';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { BlogPostCard } from '@app/components/blog/post/card';
import { useFavouritePostsPage } from '@app/composables/use-favourite-posts-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './favourite-posts.i18n';

const PAGE_SIZE = 12;

/** The blog posts the shopper liked, as the blog lists them. */
@Component({
  selector: 'app-storefront-account-favourite-posts',
  imports: [
    AccountFavouritesTabs,
    AccountLoadError,
    AccountPageHeader,
    BlogPostCard,
    UiAttrs,
    UiButton,
    UiPagination,
    UiSkeleton,
  ],
  host: { 'data-host': '' },
  templateUrl: './favourite-posts.html',
})
export class StorefrontAccountFavouritePosts {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly PAGE_SIZE = PAGE_SIZE;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/Account/FavouritePosts', MESSAGES);
    useHead({ title: () => t('title') });
    const route = useRoute();
    const localePath = useLocalePath();
    const { posts, status, refresh, page } = await useFavouritePostsPage({ pageSize: PAGE_SIZE });
    const pageLink = (target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } });
    return { t, route, localePath, posts, status, refresh, page, pageLink };
  });
}
