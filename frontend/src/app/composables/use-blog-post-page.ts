import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useI18n, useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { useRequestHeaders } from '@core/request';
import { useSiteConfig } from '@core/runtime-config';
import { defineArticle, defineImage, defineWebPage, useSchemaOrg } from '@core/schema-org';
import { ARTICLE_IMAGE_SIZES } from '@shared/constants/index';
import type { BlogPostSeriesPart } from '@shared/openapi/types.gen';
import { htmlToPlainText, youTubeVideoIds } from '@shared/utils/html';
import { servedCoverSize } from '@shared/utils/served-image-size';
import { translatedLocales } from '@shared/utils/translations';
import { useTenantStore } from '@app/stores/tenant';
import { blogQuizItems } from '@app/utils/blog-quiz';
import { missingPageError } from '@app/utils/page-error';
import { composeMetaDescription, videoDescription } from '@app/utils/seo-head';
import { extractTranslated, resolveTranslated } from '@app/utils/translate';
import { useApi, useLazyApi } from './use-api';
import { useArticleRead } from './use-article-read';
import { useBlogAuthorPerson } from './use-blog-author-person';
import { useBlogCoverPosition } from './use-blog-cover-position';
import { useDocumentLocales } from './use-document-locales';
import { useFaqSchema } from './use-faq-schema';
import { useHtmlContent } from './use-html-content';
import { useMediaStreamImage } from './use-media-stream-image';
import { useMetaPixel } from './use-meta-pixel';
import { useOgImage } from './use-og-image';
import { useReadingStreak } from './use-reading-streak';
import { useRecordingHold } from './use-recording-hold';
import { useSetupScope } from './use-setup-scope';
import { useUrls } from './use-urls';
import { useViewCount } from './use-view-count';

/** Another part of the series a post is in, as a link to it needs. */
export interface BlogSeriesPart {
  title: string;
  to: string;
}

/** Where a post stands in its series, in the page's language. */
export interface BlogSeriesPlace {
  name: string;
  position: number;
  total: number;
  previous?: BlogSeriesPart;
  next?: BlogSeriesPart;
}

/**
 * Everything a blog post page needs that is not its drawing: the post,
 * its category and author, the 404/503 a missing or failing post
 * becomes, the title, subtitle and sanitised-for-media body, the head
 * (title, description, author, canonical, Open Graph, schema.org with the
 * videos the body shows), the view count, the read event and the related
 * posts. The breadcrumb's schema is each drawing's own, from the trail it
 * draws.
 *
 * Shared by every drawing of the post (`components/storefront/blog-post.ts` and
 * the tenants' own), so the request, its keys and the SEO are decided once.
 * Call it from a body's `asyncSetup`, before the first `await`.
 */
export async function useBlogPostPage(options: {
  /**
   * The post: the one the route names (`app/pages/blog/post/id/slug.ts`),
   * or the one a builder preview draws its article templates on
   * (`useBuilderPreviewRecord`). Not a positive integer is a 404.
   */
  postId: number;
  /** The article column's width: inline images are requested no wider. */
  articleMaxWidth: number;
  /** The element the drawing puts right after the post's text. */
  articleEnd: Signal<HTMLElement | null | undefined>;
}) {
  const { t, locale } = useI18n();
  const siteConfig = useSiteConfig();
  const img = useMediaStreamImage();
  const ogImageOf = useOgImage();
  const coverPosition = useBlogCoverPosition();
  // Before the first await, like every composable here: after one there is no
  // injection context, so what is registered then does not end with the page.
  const { transformImages } = useHtmlContent();
  const { declare, canonicalUrl } = useDocumentLocales();
  const { blogPostUrl } = useUrls();
  const localePath = useLocalePath();
  const inPageScope = useSetupScope();
  const { holdWhile } = useRecordingHold();

  const blogPostId = computed(() => (Number.isInteger(options.postId) && options.postId > 0 ? options.postId : null));

  if (!blogPostId()) {
    throw missingPageError(t);
  }

  // Registered before the first await: a lifecycle hook set after one has no
  // component to belong to.
  // Track view count using composable (client-side only, fire-and-forget)
  const { trackView } = useViewCount();
  onMounted(() => {
    trackView('blog', blogPostId()!);
  });
  // A read tells the store's Meta Pixel (whose consent is its own) and counts
  // for its reading reward. The title and category are declared further down:
  // they are read when the post has been read, long after setup.
  const { trackBlogRead } = useMetaPixel();
  const readingStreak = useReadingStreak();
  useArticleRead({
    articleEnd: options.articleEnd,
    postId: blogPostId,
    onRead: () => {
      trackBlogRead({
        contentName: blogPostTitle(),
        contentCategory: blogPostCategoryName() || undefined,
        contentIds: [String(blogPostId())],
      });
      void readingStreak.report();
    },
  });

  // Below-the-fold content, lazy so it never blocks navigation. Started
  // before the first await: it needs only the id, and a request started after
  // an await has no injection context, so it outlives the page.
  const { data: relatedPosts, status: relatedPostsStatus } = useLazyApi(
    `/api/blog/posts/${blogPostId()!}/related-posts`,
    {
      key: `relatedPosts${blogPostId()!}`,
      method: 'GET',
    },
  );

  const blogPostRequest = useApi(`/api/blog/posts/${blogPostId()!}`, {
    key: `blogPost${blogPostId()!}`,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      languageCode: locale,
    },
  });
  const { data: blogPost, refresh } = blogPostRequest;

  // The post's author as the Person their page names too. Before the
  // await: what it adds to the head ends with the page only when added in its
  // injection context, which an await leaves.
  const authorPersonId = useBlogAuthorPerson(() => blogPost()?.author);

  const { error: blogPostError } = await blogPostRequest;

  if (blogPostError() || !blogPost()) {
    // Normalize upstream 5xx to 503 (see pages/products/id/slug.ts):
    // temporary for crawlers + retryable by error.ts's one-shot reload.
    throw missingPageError(t, blogPostError());
  }

  // Critical data (needed for initial render): the category. The author
  // is the post's own `author`, the same record `/api/blog/authors/{id}`
  // answers with, so it is read from there, not fetched a second time.
  const categoryId = blogPost()!.category.id;
  const { data: blogPostCategory } = await inPageScope(() =>
    useApi(`/api/blog/categories/${categoryId}`, {
      key: `blogCategory-${categoryId}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        languageCode: locale,
      },
      pick: ['id', 'translations'],
    }),
  );

  const blogPostAuthor = computed(() => blogPost()?.author);

  const blogPostBody = computed(() => {
    const rawBody = extractTranslated(blogPost(), 'body', locale()) ?? '';
    return transformImages(rawBody, { maxWidth: options.articleMaxWidth });
  });

  const blogPostTitle = computed(() => extractTranslated(blogPost(), 'title', locale()) ?? '');

  // The language the body drawn is written in: an untranslated post shows
  // another one than the page's, and is read aloud in it.
  const blogPostLanguage = computed(
    () => resolveTranslated(blogPost(), 'body', locale(), [useTenantStore().defaultLocale()])?.locale ?? locale(),
  );

  const blogPostSubtitle = computed(() => extractTranslated(blogPost(), 'subtitle', locale()) ?? '');

  const blogPostSeoKeywords = computed(() => extractTranslated(blogPost(), 'seoKeywords', locale()) ?? '');

  const blogPostSeoTitle = computed(() => extractTranslated(blogPost(), 'seoTitle', locale()) || blogPostTitle() || '');

  // Google appends the site name to a SHORT title and leaves a long one
  // alone — which is exactly why only the three shortest posts were
  // reported as "Page and SERP titles do not match". Mirroring that rule
  // makes the page title agree with the SERP in both directions.
  //
  // A blanket suffix would trade one mismatch for another: 34 of 79 posts
  // would land past the ~60 character display budget (15 already are),
  // where the brand is truncated away again and the extra characters buy
  // nothing. Only append it when it actually fits.
  const TITLE_DISPLAY_BUDGET = 60;

  const blogPostDocumentTitle = computed(() => {
    const title = blogPostSeoTitle();
    const suffix = ` | ${siteConfig.name}`;
    return title.length + suffix.length <= TITLE_DISPLAY_BUDGET ? `${title}${suffix}` : title;
  });

  // The operator's own `seo_description` wins untouched. Failing that the
  // subtitle leads — but it is editorial copy written as a strapline, often
  // under 110 characters, the length site-audit tools report as "meta
  // description too short". So a short subtitle is EXTENDED with the article's
  // opening text instead of standing alone: the hand-written words stay, and
  // the snippet fills the space Google is willing to give it.
  //
  // Derived from the BODY, not `contentPreview`: the preview is the first
  // 200 characters of raw HTML, so markup and character references eat an
  // unpredictable share of it and what survives stripping can be almost
  // nothing. `undefined` (not '') as the last resort so the tag is omitted
  // rather than emitted empty — Google cannot fall back to generating a
  // snippet when the attribute is present but blank.
  const blogPostDescription = computed(() => {
    const post = blogPost();
    const seoDescription = extractTranslated(post, 'seoDescription', locale());
    if (seoDescription) return seoDescription;

    const bodyText = htmlToPlainText(extractTranslated(post, 'body', locale()) ?? '');
    return composeMetaDescription([blogPostSubtitle(), bodyText]);
  });

  const blogPostCategoryName = computed(() => extractTranslated(blogPostCategory(), 'name', locale()) || '');

  // Django counts only the parts this reader may see, so a series with one
  // of them says nothing: there is no other part to go to.
  const seriesPart = (part: BlogPostSeriesPart | null): BlogSeriesPart | undefined =>
    part
      ? {
          title: extractTranslated(part, 'title', locale()) ?? '',
          to: localePath({ path: blogPostUrl(part.id, part.slug) }),
        }
      : undefined;
  const blogPostSeries = computed((): BlogSeriesPlace | undefined => {
    const series = blogPost()?.series;
    if (!series || series.total < 2) return undefined;
    return {
      name: extractTranslated(series, 'name', locale()) ?? '',
      position: series.position,
      total: series.total,
      previous: seriesPart(series.previous),
      next: seriesPart(series.next),
    };
  });

  // An answer cached by the release before this one has no `quiz`; it lives
  // for minutes after a deploy (`BlogPostDetailViewSet`).
  const blogPostQuiz = computed(() =>
    blogQuizItems(blogPost()?.quiz ?? [], locale(), useTenantStore().defaultLocale()),
  );
  // The quiz tells the reader that the answers are not sent to the store.
  inPageScope(() => holdWhile(() => blogPostQuiz().length > 0));

  const blogAuthorFullName = computed(() => {
    const author = blogPostAuthor();
    if (!author?.user) return '';
    return `${author.user.firstName || ''} ${author.user.lastName || ''}`.trim();
  });

  // The og:image and the Article's images: the cover in the three shapes
  // Google asks for, each an ImageObject the graph names once, each stating
  // the size it is served at. The 16:9 one is also the page's primary image,
  // by reference, not as a second copy. Read from the post as it is now, so a
  // refreshed post never keeps an old cover.
  const coverPath = computed(() => blogPost()?.mainImagePath);
  const coverSize = computed(() => ({
    width: blogPost()?.mainImageWidth,
    height: blogPost()?.mainImageHeight,
  }));
  const ogImage = computed(() => ogImageOf(coverPath(), coverSize(), coverPosition()));
  const coverImageId = (size: { width: number; height: number }) =>
    `${canonicalUrl()}#/schema/image/cover-${size.width}x${size.height}`;
  const [PRIMARY_IMAGE_SIZE] = ARTICLE_IMAGE_SIZES;
  const articleImages = ARTICLE_IMAGE_SIZES.map((size) =>
    computed(() => {
      const path = coverPath();
      return path
        ? defineImage({
            '@id': coverImageId(size),
            ...servedCoverSize(coverSize(), size),
            url: img(
              path,
              {
                ...size,
                fit: 'cover',
                position: coverPosition(),
                format: 'png',
              },
              {
                provider: 'mediaStream',
              },
            ),
          })
        : undefined;
    }),
  );

  // The canonical and the hreflang set are built from the post's OWN
  // id+slug, never from route.path: the [slug] segment is decorative (the
  // id resolves the record), so /{id}/anything renders the same page and
  // — self-canonicalising — every variant became its own indexable URL.
  // Declaring the document hands that to setupPageHeader, which names the
  // locale each version really exists in; a page writing its own
  // canonical or hreflang is what pointed every /en/** post at the Greek
  // URL.
  declare(translatedLocales(blogPost()!.translations, 'body'), blogPostUrl(blogPost()!.id, blogPost()!.slug));

  inPageScope(() => {
    useSeoMeta({
      // '%s' because the brand suffix is applied conditionally above; the
      // global template would append it unconditionally.
      titleTemplate: '%s',
      title: () => blogPostDocumentTitle(),
      description: () => blogPostDescription(),
      ogDescription: () => blogPostDescription(),
      ogImage: () => ogImage()?.url,
      ogImageWidth: () => ogImage()?.width,
      ogImageHeight: () => ogImage()?.height,
      // Only beside the cover: without one the og:image is the store's logo,
      // which app.ts's default alt (the store's name) describes.
      ogImageAlt: () => (ogImage() ? blogPostTitle() : undefined),
      ogType: 'article',
      ogUrl: () => canonicalUrl(),
      twitterCard: 'summary_large_image',
      // The post's author, over the store's `seoAuthor` that setupPageHeader
      // writes on every page.
      author: () => blogAuthorFullName() || undefined,
    });
  });

  // The videos the article shows, as Django knows them from YouTube, each
  // listed once: only one that plays in the body drawn here is declared, so a
  // video that opens on YouTube (Made For Kids, or not known) is not.
  // A raw node, not `defineVideo`: that one copies the page's cover in as the video's
  // image. The facade stays the only player on the page, so nobody is contacted before the
  // visitor presses it.
  // The body is parsed only for a post Django lists a video of.
  const shownVideoIds = blogPost()!.videos.length
    ? youTubeVideoIds(blogPostBody(), blogPost()!.embeddedVideos)
    : new Set<string>();
  const videos = blogPost()!
    .videos.filter((video) => shownVideoIds.has(video.videoId))
    .map((video) => ({
      '@type': 'VideoObject',
      '@id': `${canonicalUrl()}#/schema/video/${video.videoId}`,
      name: video.name,
      description: videoDescription(video, blogPostDescription()),
      thumbnailUrl: video.thumbnailUrl,
      uploadDate: video.uploadDate,
      duration: video.duration,
      embedUrl: video.embedUrl,
    }));

  inPageScope(() => {
    useSchemaOrg([
      ...articleImages,
      ...videos,
      // The post's cover, not the store's logo, which the schema module puts
      // there when the page names nothing.
      defineWebPage(
        computed(() => ({
          primaryImageOfPage: coverPath() ? { '@id': coverImageId(PRIMARY_IMAGE_SIZE) } : undefined,
        })),
      ),
      defineArticle(
        computed(() => ({
          author: { '@id': authorPersonId() },
          keywords: blogPostSeoKeywords() ? [blogPostSeoKeywords()] : undefined,
          headline: blogPostSeoTitle(),
          description: blogPostDescription(),
          image: coverPath() ? ARTICLE_IMAGE_SIZES.map((size) => ({ '@id': coverImageId(size) })) : undefined,
          datePublished: blogPost()?.publishedAt || undefined,
          dateModified: blogPost()?.updatedAt || undefined,
          articleSection: blogPostCategoryName() ? [blogPostCategoryName()] : undefined,
          // What the page says of the series. Its page link stays in
          // `mainEntityOfPage`.
          isPartOf: blogPostSeries() ? { '@type': 'CreativeWorkSeries', name: blogPostSeries()!.name } : undefined,
          position: blogPostSeries()?.position,
          video: videos.length ? videos.map((video) => ({ '@id': video['@id'] })) : undefined,
        })),
      ),
    ]);
    useFaqSchema(extractTranslated(blogPost(), 'body', locale()));
  });

  return {
    canonicalUrl,
    blogPostId,
    blogPost,
    refresh,
    blogPostAuthor,
    blogAuthorFullName,
    blogPostCategoryName,
    blogPostTitle,
    blogPostSubtitle,
    blogPostBody,
    blogPostLanguage,
    blogPostSeries,
    blogPostQuiz,
    relatedPosts,
    relatedPostsStatus,
  };
}
