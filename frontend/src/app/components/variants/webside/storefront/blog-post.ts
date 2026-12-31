import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useShare } from '@core/browser';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { defineBreadcrumb, useSchemaOrg } from '@core/schema-org';
import { UiBadge } from '@ui/badge/badge';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { BLOG_POST_COMMENTS_ID } from '@shared/constants/index';
import { hasFaqAccordion, WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH } from '@shared/utils/html';
import { Anchor } from '@app/components/anchor';
import { BlogLevel } from '@app/components/blog/level';
import { BlogListen } from '@app/components/blog/listen';
import { BlogQuiz } from '@app/components/blog/quiz';
import { BlogReadingAids } from '@app/components/blog/reading-aids';
import { BlogSeriesNext } from '@app/components/blog/series-next';
import { BlogSeriesPlace } from '@app/components/blog/series-place';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { PageSectionAnchorMark } from '@app/components/page-section/anchor-mark';
import { PageSectionStack } from '@app/components/page-section/stack';
import { PageTrail } from '@app/components/page/trail';
import { ShareLinks } from '@app/components/share/links';
import { ShopTime } from '@app/components/shop-time';
import { WebsideAccountLoginFormModal } from '@app/components/variants/webside/account/login/form-modal';
import { WebsideBlogContent } from '@app/components/variants/webside/blog/blog-content';
import { WebsideBlogPostCardSkeleton } from '@app/components/variants/webside/blog/post/card/skeleton';
import { WebsideBlogPostComments } from '@app/components/variants/webside/blog/post/comments/comments';
import { WebsideBlogPostsCarousel } from '@app/components/variants/webside/blog/posts/carousel';
import { WebsideButtonBlogPostLike } from '@app/components/variants/webside/button/blog/post/like';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useBlogPostPage } from '@app/composables/use-blog-post-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useLikedBlogPost } from '@app/composables/use-liked-blog-posts';
import { useSectionsAroundAnchor } from '@app/composables/use-page-anchor';
import { provideHeadingSections } from '@app/composables/use-page-section-placement';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useUrls } from '@app/composables/use-urls';
import { splitBlogArticle } from '@app/utils/blog-headings';
import { blogCommentCount } from '@app/utils/blog-post-count';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './blog-post.i18n';

// An "updated" line only earns its place when the post really changed
// after going live. `updatedAt` is set on every save, so a
// just-published post has the two stamps within milliseconds of each
// other; a 60s floor keeps that noise out without hiding a genuine
// same-day correction.
const UPDATED_AFTER_PUBLISH_THRESHOLD_MS = 60_000;

const PHONE_COVER_WIDTH = 400;

// Webside's drawing of the post page. The post, its category and author,
@Component({
  selector: 'app-webside-storefront-blog-post',
  imports: [
    Anchor,
    BlogLevel,
    BlogListen,
    BlogQuiz,
    BlogReadingAids,
    BlogSeriesNext,
    BlogSeriesPlace,
    ImgWithFallback,
    PageSectionAnchorMark,
    PageSectionStack,
    PageTrail,
    ShareLinks,
    ShopTime,
    UiBadge,
    UiBreadcrumb,
    UiButton,
    UiIcon,
    UiSkeleton,
    UiSlot,
    WebsideAccountLoginFormModal,
    WebsideBlogContent,
    WebsideBlogPostCardSkeleton,
    WebsideBlogPostComments,
    WebsideBlogPostsCarousel,
    WebsideButtonBlogPostLike,
    WebsidePageWrapper,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-post.html',
})
export class WebsideStorefrontBlogPost {
  readonly postId = input.required<number>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly blogCommentCount = blogCommentCount;
  protected readonly hasFaqAccordion = hasFaqAccordion;
  protected readonly String = String;
  protected readonly countTo = countTo;

  protected readonly mounted = useMounted();
  private readonly articleTitleRef = viewChild<ElementRef<HTMLElement>>('articleTitleRef');
  protected readonly articleTitle = computed(() => this.articleTitleRef()?.nativeElement ?? null);
  private readonly articleBodyRef = viewChild<ElementRef<HTMLElement>>('articleBodyRef');
  protected readonly articleBody = computed(() => this.articleBodyRef()?.nativeElement ?? null);
  private readonly articleEndRef = viewChild<ElementRef<HTMLElement>>('articleEndRef');
  private readonly articleEnd = computed(() => this.articleEndRef()?.nativeElement ?? null);

  protected readonly state = asyncSetup(async (scope) => {
    const { t, locale } = useStoreI18n('components/variants/webside/Storefront/BlogPost', MESSAGES);
    const localePath = useLocalePath();
    const { blogAuthorUrl, blogCategoryUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const readingAids = useStorePreference('blogReadingAids');
    const listen = useStorePreference('blogListen');
    /** The sign-in a guest may open from the finished quiz. */
    const quizSignInOpen = signal(false);
    const {
      canonicalUrl,
      blogPostId,
      blogPost,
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
    } = await useBlogPostPage({
      postId: this.postId(),
      articleMaxWidth: WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH,
      articleEnd: this.articleEnd,
    });
    await scope(() => useLikedBlogPost(blogPostId));
    // The store's own sections above and below the post (a promo banner, a
    // signup, a CTA): the published 'blog-post' page, whose anchor is the article.
    const { sections } = await scope(() => useBuilderSections('blog-post'));
    const { above, anchor, below } = scope(() => useSectionsAroundAnchor(() => sections(), 'blog-post'));
    const { sections: middleSections } = await scope(() => useBuilderSections('blog-post-middle'));
    const split = computed(() => (middleSections().length ? splitBlogArticle(blogPostBody()) : null));
    // What `page_contents` lists, in page order; the middle ones stand only where the article is split for them.
    scope(() => provideHeadingSections(() => [...above(), ...(split() ? middleSections() : []), ...below()]));
    // The cover spans the article column (`max-w-2xl`), the same HTML for every
    // visitor: a phone draws it narrower at the same shape. `sizes` is
    // a `breakpoint:width` list (a media-query string is not read):
    // up to `sm` the column is the screen less its gutter, at most
    // `PHONE_COVER_WIDTH`; from `sm` it is the column.
    const COVER_SIZE = { width: WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH, height: 340 } as const;
    const COVER_SIZES = `xs:${PHONE_COVER_WIDTH}px sm:${COVER_SIZE.width}px`;
    const hasBeenUpdatedSincePublish = computed(() => {
      const post = blogPost();
      if (!post?.publishedAt || !post?.updatedAt) return false;

      const published = new Date(post.publishedAt).getTime();
      const updated = new Date(post.updatedAt).getTime();
      if (Number.isNaN(published) || Number.isNaN(updated)) return false;

      return updated - published > UPDATED_AFTER_PUBLISH_THRESHOLD_MS;
    });
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath('blog'),
        label: t('breadcrumb.items.blog.label'),
      },
      // The post's category, linked to its page; one with no name in this
      // language is left out rather than shown as an empty link.
      ...(blogPost()?.category && blogPostCategoryName()
        ? [
            {
              to: localePath(pathLocation(blogCategoryUrl(blogPost()!.category))),
              label: blogPostCategoryName(),
            },
          ]
        : []),
      {
        to: localePath({
          name: 'blog-post-id-slug',
          params: {
            id: blogPostId() ?? '',
            slug: blogPost()?.slug ?? '',
          },
        }),
        label: blogPostTitle(),
      },
    ]);
    // Where the page stands, for search engines: said whether the store shows the trail or not.
    scope(() =>
      useSchemaOrg([
        defineBreadcrumb(
          computed(() => ({
            itemListElement: items().map((crumb, index) => ({
              name: crumb.label,
              item: index === items().length - 1 ? canonicalUrl() : crumb.to,
            })),
          })),
        ),
      ]),
    );
    const shareOptions = computed(() => ({
      title: blogPostTitle(),
      text: blogPostSubtitle() || '',
      url: isClient ? window.location.href : '',
    }));
    const { share, isSupported } = scope(() => useShare(shareOptions));
    const startShare = async () => {
      try {
        await share();
      } catch (error) {
        log.error({ action: 'share:failed', error });
      }
    };
    // Hides the comments-count button; the comments section itself
    // self-gates inside BlogPostComments.
    const blogCommentsEnabled = scope(() => useStoreFeature('blogComments'));
    const likeClicked = ({ likesCount }: { blogPostId: number; liked: boolean; likesCount: number }) => {
      if (blogPost()) blogPost.set({ ...blogPost()!, likesCount });
    };
    const scrollToComments = () => {
      const comments = document.getElementById(BLOG_POST_COMMENTS_ID);
      if (comments) {
        if (window.location.hash !== `#${BLOG_POST_COMMENTS_ID}`) {
          window.location.hash = `#${BLOG_POST_COMMENTS_ID}`;
        }
        comments.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    return {
      t,
      locale,
      blogAuthorUrl,
      coverPosition,
      readingAids,
      listen,
      quizSignInOpen,
      blogPost,
      blogPostAuthor,
      blogAuthorFullName,
      blogPostTitle,
      blogPostBody,
      blogPostLanguage,
      blogPostSeries,
      blogPostQuiz,
      relatedPosts,
      relatedPostsStatus,
      above,
      anchor,
      below,
      middleSections,
      split,
      COVER_SIZE,
      COVER_SIZES,
      hasBeenUpdatedSincePublish,
      items,
      shareOptions,
      isSupported,
      startShare,
      blogCommentsEnabled,
      likeClicked,
      scrollToComments,
    };
  });
}
