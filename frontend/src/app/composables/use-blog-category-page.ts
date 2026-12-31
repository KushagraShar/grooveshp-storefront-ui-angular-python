import { computed, signal } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useI18n, useLocalePath } from '@core/i18n';
import { useRequestHeaders } from '@core/request';
import { useRoute } from '@core/routing/router';
import { useSiteConfig } from '@core/runtime-config';
import { defineItemList, defineWebPage, useSchemaOrg } from '@core/schema-org';
import type { BlogPost } from '@shared/openapi/types.gen';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import { blogPostPath } from '@shared/utils/entity-paths';
import { translatedLocales } from '@shared/utils/translations';
import type { EntityOrdering } from '@app/types/ordering';
import { missingPageError } from '@app/utils/page-error';
import { extractTranslated } from '@app/utils/translate';
import { useApi, useLazyApi } from './use-api';
import { useDocumentLocales } from './use-document-locales';
import { useFaqSchema } from './use-faq-schema';
import { useHtmlContent } from './use-html-content';
import { useListPage } from './use-list-page';
import { useOgImage } from './use-og-image';
import { useOrdering } from './use-ordering';
import { usePagination } from './use-pagination';
import { useSetupScope } from './use-setup-scope';

/**
 * Everything a blog category page needs that is not its drawing: the
 * category (404 when there is none), its posts a page at a time in the
 * URL's ordering, the pagination and ordering controls, and the head
 * (title, description, canonical, Open Graph).
 *
 * Shared by every drawing of the page (`components/storefront/blog-category.ts`
 * and the tenants' own), so the requests, their keys, the SEO, the store's own
 * text above and below the posts and the structured data (`CollectionPage`, the
 * page's posts as an `ItemList`, the questions of that text) are decided once;
 * each design adds the `BreadcrumbList` of the trail it draws. The document
 * title's wording stays in each page's own messages: `documentTitle` turns the
 * category's name into it, unless the store wrote the category's own SEO title.
 * Call it from a body's `asyncSetup`, before the first `await`.
 */
export async function useBlogCategoryPage(options: {
  /** The category: the one the route names, or the one a builder preview draws the page on. */
  categoryId: string;
  documentTitle: (name: string) => string;
}) {
  const { locale, t } = useI18n();
  const route = useRoute();
  const ogImageOf = useOgImage();
  const { declare, canonicalUrl } = useDocumentLocales();
  const { sanitizeVisibleArticle } = useHtmlContent();
  const localePath = useLocalePath();
  const baseUrl = useSiteConfig().url;
  const inPageScope = useSetupScope();

  const paginationType = PaginationTypeEnum.PAGE_NUMBER;
  const { categoryId } = options;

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

  // Started before the category is awaited: the posts need only the route, and
  // after an await there is no injection context, so a request started there is
  // never torn down with the page and a later mount reads its stale query.
  const { data: posts, status: postStatus } = useLazyApi(`/api/blog/categories/${categoryId}/posts`, {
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

  const {
    data: category,
    status: categoryStatus,
    error,
  } = await useApi(`/api/blog/categories/${categoryId}`, {
    key: `blogCategory${categoryId}`,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      languageCode: locale,
    },
  });

  if (error() || !category()) {
    // Normalize upstream 5xx to 503 (see pages/products/id/slug.ts):
    // temporary for crawlers + retryable by error.ts's one-shot reload. A
    // 404 here would also be taken for a page that is gone, and redirected.
    throw missingPageError(t, error());
  }

  const categoryTitle = computed(() => {
    return extractTranslated(category?.(), 'name', locale()) || '';
  });

  // `undefined`, never '': an empty value still emits
  // `<meta name="description" content>`, which is strictly worse than no
  // tag at all — Google cannot fall back to generating a snippet, and
  // Ahrefs reports it as "Meta description tag missing or empty".
  // Omitting it lets the site-level description apply instead.
  // The store's own SEO description wins over the category's description.
  const categoryDescription = computed(() => {
    return (
      extractTranslated(category?.(), 'seoDescription', locale()) ||
      extractTranslated(category?.(), 'description', locale()) ||
      undefined
    );
  });

  const totalPosts = computed(() => category()?.postCount || 0);

  const pagination = computed(() => {
    if (!posts()?.count) return;
    return usePagination<BlogPost>(posts()!);
  });

  const orderingOptions = computed(() => {
    return useOrdering(entityOrdering());
  });

  const ogImage = computed(() =>
    ogImageOf(category()?.mainImagePath, {
      width: category()?.mainImageWidth,
      height: category()?.mainImageHeight,
    }),
  );

  // The canonical and the hreflang set are built from the entity's OWN
  // id+slug, never from route.path: the [slug] segment is decorative (the
  // id resolves the record), so /{id}/anything renders the same page and —
  // self-canonicalising — every variant became its own indexable URL.
  // Declaring the document (useDocumentLocales) hands that to
  // setupPageHeader, which names the locale each version really exists in;
  // a page writing its own canonical or hreflang is what pointed every
  // /en/** page at the Greek URL.
  declare(
    translatedLocales(category()?.translations, 'name'),
    `/blog/category/${category()?.id}/${category()?.slug}`,
  );

  // The store's own SEO title when it wrote one. Otherwise the name with a
  // qualifier: a bare category name ("PC", "AI") is a 2-3 character title
  // that tells a searcher nothing about the page. The name still drives
  // the H1 and breadcrumb; only the document title changes.
  const categoryDocumentTitle = computed(() => {
    const seoTitle = extractTranslated(category(), 'seoTitle', locale());
    if (seoTitle) return seoTitle;
    return categoryTitle() ? options.documentTitle(categoryTitle()) : '';
  });

  inPageScope(() => {
    useSeoMeta({
      title: () => categoryDocumentTitle(),
      ogUrl: () => canonicalUrl(),
      description: () => categoryDescription(),
      ogDescription: () => categoryDescription(),
      ogImage: () => ogImage()?.url,
      ogImageWidth: () => ogImage()?.width,
      ogImageHeight: () => ogImage()?.height,
      // Only beside the category's own picture: without one the og:image is
      // the store's logo, which app.ts's default alt describes.
      ogImageAlt: () => (ogImage() ? categoryTitle() : undefined),
    });

    useHead({
      title: categoryDocumentTitle,
    });
  });

  // The store's own text above and below the posts, as the rich text it
  // wrote (Django's detail read alone carries it, not the category lists).
  const categoryIntro = computed(() =>
    sanitizeVisibleArticle(extractTranslated(category(), 'introText', locale()), category()?.embeddedVideos ?? []),
  );
  const categoryFooter = computed(() =>
    sanitizeVisibleArticle(extractTranslated(category(), 'footerText', locale()), category()?.embeddedVideos ?? []),
  );

  // A collection of posts, the ones on this page in order, each at its
  // address in the page's language. Positions continue from the page's
  // offset. `itemListElement` is object-typed, so the node is one computed
  // (see useProductsPage).
  inPageScope(() => {
    useSchemaOrg([
      defineWebPage({ '@type': 'CollectionPage' }),
      defineItemList(
        computed(() => ({
          name: categoryTitle(),
          itemListElement: (posts()?.results ?? []).map((post, index) => ({
            '@type': 'ListItem' as const,
            position: (page() - 1) * pageSize() + index + 1,
            url: `${baseUrl}${localePath({ path: blogPostPath(post.id, post.slug) })}`,
            name: extractTranslated(post, 'title', locale()) ?? '',
          })),
        })),
      ),
    ]);
    // From the stored texts: the drawn ones add a line under a video.
    useFaqSchema(
      `${extractTranslated(category(), 'introText', locale()) ?? ''}${extractTranslated(category(), 'footerText', locale()) ?? ''}`,
    );
  });

  return {
    canonicalUrl,
    categoryStatus,
    posts,
    postStatus,
    categoryTitle,
    categoryIntro,
    categoryFooter,
    totalPosts,
    pagination,
    ordering,
    orderingOptions,
    paginationType,
  };
}
