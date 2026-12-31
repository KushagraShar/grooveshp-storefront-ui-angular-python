import { computed, signal } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useI18n } from '@core/i18n';
import { useRequestHeaders } from '@core/request';
import { useRoute } from '@core/routing/router';
import type { BlogPost } from '@shared/openapi/types.gen';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import { htmlToPlainText } from '@shared/utils/html';
import { useTenantStore } from '@app/stores/tenant';
import type { EntityOrdering } from '@app/types/ordering';
import { missingPageError } from '@app/utils/page-error';
import { composeMetaDescription } from '@app/utils/seo-head';
import { extractTranslated } from '@app/utils/translate';
import { useApi, useLazyApi } from './use-api';
import { useBlogAuthorPerson } from './use-blog-author-person';
import { useDocumentLocales } from './use-document-locales';
import { useHtmlContent } from './use-html-content';
import { useListPage } from './use-list-page';
import { useMediaStreamImage } from './use-media-stream-image';
import { useOgImage } from './use-og-image';
import { useOrdering } from './use-ordering';
import { usePagination } from './use-pagination';
import { useSetupScope } from './use-setup-scope';
import { useUrls } from './use-urls';

/**
 * Everything a blog author page needs that is not its drawing: the author
 * (404 when there is none), their posts a page at a time in the URL's
 * ordering, the figures, the bio, the avatar, the pagination and ordering
 * controls, and the head (title, description, canonical, Open Graph,
 * schema.org Person).
 *
 * Shared by every drawing of the page (`components/storefront/blog-author.ts`
 * and the tenants' own). The document title's wording stays in each page's own
 * messages: `documentTitle` turns the author's name into it. Call it from a
 * body's `asyncSetup`, before the first `await`.
 */
export async function useBlogAuthorPage(options: {
  /** The author: the one the route names, or the one a builder preview draws the page on. */
  authorId: string;
  documentTitle: (name: string) => string;
}) {
  const { locale, t } = useI18n();
  const route = useRoute();
  const img = useMediaStreamImage();
  const ogImageOf = useOgImage();
  const tenantStore = useTenantStore();
  const { blogAuthorUrl } = useUrls();
  const { sanitizeVisibleArticle } = useHtmlContent();
  const { declare, canonicalUrl } = useDocumentLocales();
  const inPageScope = useSetupScope();

  const paginationType = PaginationTypeEnum.PAGE_NUMBER;
  const { authorId } = options;

  // The author-posts endpoint reuses the AUTHOR filterset's ordering
  // allow-list (id / createdAt / updatedAt / user_* / website), so the
  // post-specific keys the blog list offers would 400 here. Only
  // createdAt is exposed, which is the one that makes sense anyway.
  const defaultOrdering = '-createdAt';
  const ordering = computed(() => route.query.ordering || defaultOrdering);
  const page = useListPage(computed(() => ordering() !== defaultOrdering));
  const pageSize = signal(15);
  const entityOrdering = signal<EntityOrdering<any>>([
    {
      value: 'createdAt',
      label: t('ordering.created_at'),
      options: ['ascending', 'descending'],
    },
  ]);

  // Started before the author is awaited: the posts need only the route, and
  // after an await there is no injection context, so a request started there is
  // never torn down with the page and a later mount reads its stale query.
  const { data: posts, status: postStatus } = useLazyApi(`/api/blog/authors/${authorId}/posts`, {
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      pageSize: pageSize,
      page: page,
      ordering: ordering,
      paginationType: paginationType,
      languageCode: locale,
    },
  });

  const authorRequest = useApi(`/api/blog/authors/${authorId}`, {
    key: `blogAuthor${authorId}`,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      languageCode: locale,
    },
  });
  const author = authorRequest.data;

  // The bio is rich text (a Django `RichTextField`, like a post body):
  // sanitised for the page, reduced to plain text for meta and schema.org.
  const authorBio = computed(() => extractTranslated(author(), 'bio', locale()) ?? '');
  const authorBioHtml = computed(() => sanitizeVisibleArticle(authorBio(), author()?.embeddedVideos ?? []));
  // From the stored text: the drawn one adds a line under a video.
  const authorBioText = computed(() => htmlToPlainText(authorBio()));

  // The author as the Person every one of their posts names. Before the
  // await: what it adds to the head ends with the page only when added in its
  // injection context, which an await leaves.
  useBlogAuthorPerson(author, { description: authorBioText });

  const { error } = await authorRequest;

  if (error() || !author()) {
    // Normalize upstream 5xx to 503 (see pages/products/id/slug.ts):
    // temporary for crawlers + retryable by error.ts's one-shot reload. A
    // 404 here would also be taken for a page that is gone, and redirected.
    throw missingPageError(t, error());
  }

  const authorName = computed(() => {
    const user = author()?.user;
    if (!user) return '';
    return `${user.firstName || ''} ${user.lastName || ''}`.trim();
  });

  // Bounded to the meta description budget on a word boundary so a long
  // biography is not cut mid-word by search engines; returns `undefined`,
  // never '', when empty so no blank `<meta name="description" content>`
  // is emitted.
  const metaDescription = computed(() => composeMetaDescription([authorBioText()]));

  const totalPosts = computed(() => author()?.numberOfPosts || 0);
  const totalLikes = computed(() => author()?.totalLikesReceived || 0);

  const avatarSrc = computed(() => {
    const path = author()?.user?.mainImagePath;
    if (!path) return undefined;
    return img(
      path,
      { width: 192, height: 192, fit: 'cover' },
      {
        provider: 'mediaStream',
      },
    );
  });

  const pagination = computed(() => {
    if (!posts()?.count) return;
    return usePagination<BlogPost>(posts()!);
  });

  const orderingOptions = computed(() => useOrdering(entityOrdering()));

  const ogImage = computed(() => {
    const user = author()?.user;
    return ogImageOf(user?.mainImagePath, { width: user?.mainImageWidth, height: user?.mainImageHeight });
  });

  // No decorative [slug] segment here, unlike the category and product
  // routes. BlogAuthor genuinely has no slug — not on the model, not in
  // the payload — and deriving one from a Greek display name would put
  // the canonical URL at the mercy of a client-side transliteration that
  // can drift between renders. The id resolves the record; that is the
  // whole URL.
  // The author page reads the same in every language the store serves (the
  // name is not translated), so it declares them all and the tenant's own
  // locales decide which are advertised.
  declare(tenantStore.availableLocales(), blogAuthorUrl(author()!.id));

  const documentTitle = computed(() => (authorName() ? options.documentTitle(authorName()) : ''));

  inPageScope(() => {
    useSeoMeta({
      title: () => documentTitle(),
      ogUrl: () => canonicalUrl(),
      description: () => metaDescription(),
      ogDescription: () => metaDescription(),
      ogImage: () => ogImage()?.url,
      ogImageWidth: () => ogImage()?.width,
      ogImageHeight: () => ogImage()?.height,
      // Only beside the author's own picture: without one the og:image is
      // the store's logo, which app.ts's default alt describes.
      ogImageAlt: () => (ogImage() ? authorName() : undefined),
    });

    useHead({
      title: documentTitle,
    });
  });

  return {
    author,
    posts,
    postStatus,
    authorName,
    authorBioHtml,
    totalPosts,
    totalLikes,
    avatarSrc,
    pagination,
    ordering,
    orderingOptions,
    paginationType,
  };
}
