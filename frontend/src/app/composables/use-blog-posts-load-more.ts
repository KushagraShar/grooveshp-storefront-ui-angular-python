import { computed, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { onDestroy } from '@core/lifecycle';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { blogPostListQuery } from '@shared/builder/blog-post-query';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogPost, PaginatedBlogPostList } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { $api } from '@app/utils/api';
import { useApiError } from './use-api-error';

/**
 * The posts of a blog band that goes on with its own list: the ones the page
 * route read, and the following pages of the SAME rule on demand.
 *
 * The band's `posts` is what its descriptor lists now (`ResolvedQuery`); its
 * `limit` is the size of a page. Each further page is read through the
 * public `/api/blog/posts` route with the question the server asked for the
 * first (`blogPostListQuery`, the twin of `_blog_post_query` in
 * `backend/app/builder/data_queries.py`), so the
 * pages are the pages of the same list in the same order. A hand-picked list
 * has nothing more to load.
 *
 * Shared by every drawing of the band (the default's, webside's and the
 * tenants' own), which each pass their own words and draw the button
 * (`PageSection/BlogPostsLoadMore`), so the request is decided once.
 *
 * What the shopper sees stays true: a failed page keeps what is shown and
 * leaves the button to try again, a post a page repeats (the list moved
 * between two reads) is shown once, and the button goes when the list has no
 * more. A page that arrives after the band was read again, or after it left
 * the page, belongs to a list nobody shows, so it is dropped, its failure
 * with it.
 */
export function useBlogPostsLoadMore(options: {
  /** What the band lists, as the page route resolved it. */
  posts: () => ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>;
  /** The block's `loadMore` setting. */
  enabled: () => boolean;
  /** The headline of the toast a failed page shows. */
  errorTitle: () => string;
}) {
  const { notify } = useApiError();
  const { locale } = useApp().$i18n;

  // The first page is the band's own; the pages after it are `more`.
  const more = signal<BlogPost[]>([]);
  const nextPage = signal(2);
  const total = signal<number | undefined>(undefined);
  const finished = signal(false);
  const loading = signal(false);
  /** How many posts the last read added: what a screen reader is told. */
  const added = signal(0);
  /** Which list a read belongs to: moved each time the band is read again. */
  let list = 0;
  // Leaving the page ends the list as reading it again does: a read still on
  // its way when the band unmounts must not toast on the next page.
  onDestroy(() => {
    list += 1;
  });

  const items = computed(() => [...options.posts().items, ...more()]);

  const filter = computed(() => {
    const { descriptor } = options.posts();
    return descriptor.mode === 'filter' ? descriptor : undefined;
  });

  const hasMore = computed(
    () =>
      options.enabled() &&
      filter() !== undefined &&
      options.posts().status === 'ok' &&
      !finished() &&
      items().length < (total() ?? options.posts().total),
  );

  // A band that is read again (another page, the page's data refreshed) is a
  // new list: what was added to the old one does not belong to it.
  watch(
    () => options.posts(),
    () => {
      list += 1;
      loading.set(false);
      more.set([]);
      nextPage.set(2);
      total.set(undefined);
      finished.set(false);
      added.set(0);
    },
  );

  async function loadMore() {
    const rule = filter();
    if (!rule || !hasMore() || loading()) return;

    const asked = list;
    loading.set(true);
    added.set(0);
    try {
      const response = await $api<PaginatedBlogPostList>('/api/blog/posts', {
        query: { ...blogPostListQuery(rule), page: nextPage(), languageCode: locale() },
      });
      if (asked !== list) return;
      const shown = new Set(items().map((post) => post.id));
      const fresh = response.results.filter((post) => !shown.has(post.id) && shown.add(post.id));
      more.set([...more(), ...fresh]);
      added.set(fresh.length);
      nextPage.update((current) => current + 1);
      total.set(response.count);
      finished.set(response.results.length === 0 || !response.links?.next);
    } catch (error) {
      if (asked !== list) return;
      log.error({ action: 'blogPosts:loadMore', error });
      notify('blog-posts:load-more', error, { title: options.errorTitle() });
    } finally {
      if (asked === list) loading.set(false);
    }
  }

  return { items, hasMore, loading, added, loadMore };
}
