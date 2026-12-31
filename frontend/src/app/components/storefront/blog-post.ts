import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useShare } from '@core/browser';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { useImage } from '@core/image';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { defineBreadcrumb, useSchemaOrg } from '@core/schema-org';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiContentToc } from '@ui/content-toc/content-toc';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { BLOG_POST_COMMENTS_ID } from '@shared/constants/index';
import { ARTICLE_COLUMN_MAX_WIDTH, hasFaqAccordion } from '@shared/utils/html';
import { AccountLoginFormModal } from '@app/components/account/login/form-modal';
import { Anchor } from '@app/components/anchor';
import { BlogArticle } from '@app/components/blog/article';
import { BlogLevel } from '@app/components/blog/level';
import { BlogListen } from '@app/components/blog/listen';
import { BlogPostCard } from '@app/components/blog/post/card';
import { BlogPostComments } from '@app/components/blog/post/comments/comments';
import { BlogQuiz } from '@app/components/blog/quiz';
import { BlogReadingAids } from '@app/components/blog/reading-aids';
import { BlogSeriesNext } from '@app/components/blog/series-next';
import { BlogSeriesPlace } from '@app/components/blog/series-place';
import { ButtonBlogPostLike } from '@app/components/button/blog/post/like';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { PageSectionAnchorMark } from '@app/components/page-section/anchor-mark';
import { PageSectionStack } from '@app/components/page-section/stack';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { ShareLinks } from '@app/components/share/links';
import { ShopTime } from '@app/components/shop-time';
import { UserAvatar } from '@app/components/user/avatar';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useBlogPostPage } from '@app/composables/use-blog-post-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useLikedBlogPost } from '@app/composables/use-liked-blog-posts';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useSectionsAroundAnchor } from '@app/composables/use-page-anchor';
import { provideHeadingSections } from '@app/composables/use-page-section-placement';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useUrls } from '@app/composables/use-urls';
import { anchorHeadings, splitBlogArticle } from '@app/utils/blog-headings';
import { blogCommentCount } from '@app/utils/blog-post-count';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './blog-post.i18n';

// An "updated" line only earns its place when the post really changed
// after going live. `updatedAt` is set on every save, so a
// just-published post has the two stamps within milliseconds of each
// other; a 60s floor keeps that noise out without hiding a genuine
// same-day correction.
const UPDATED_AFTER_PUBLISH_THRESHOLD_MS = 60_000;

/** The post drawn (`useBlogPostPage`'s `postId`). */
@Component({
  selector: 'app-storefront-blog-post',
  imports: [
    AccountLoginFormModal,
    Anchor,
    BlogArticle,
    BlogLevel,
    BlogListen,
    BlogPostCard,
    BlogPostComments,
    BlogQuiz,
    BlogReadingAids,
    BlogSeriesNext,
    BlogSeriesPlace,
    ButtonBlogPostLike,
    ImgWithFallback,
    PageBreadcrumb,
    PageSectionAnchorMark,
    PageSectionStack,
    PageTrail,
    ShareLinks,
    ShopTime,
    UiBadge,
    UiButton,
    UiContainer,
    UiContentToc,
    UiDynamic,
    UiSkeleton,
    UiSlot,
    UserAvatar,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-post.html',
})
export class StorefrontBlogPost {
  readonly postId = input.required<number>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiButton = UiButton;
  protected readonly blogCommentCount = blogCommentCount;
  protected readonly hasFaqAccordion = hasFaqAccordion;
  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  private readonly articleTitleRef = viewChild<ElementRef<HTMLElement>>('articleTitleRef');
  protected readonly articleTitle = computed(() => this.articleTitleRef()?.nativeElement);
  private readonly articleBodyRef = viewChild<ElementRef<HTMLElement>>('articleBodyRef');
  protected readonly articleBody = computed(() => this.articleBodyRef()?.nativeElement);
  private readonly articleEndRef = viewChild<ElementRef<HTMLElement>>('articleEndRef');
  private readonly articleEnd = computed(() => this.articleEndRef()?.nativeElement);

  protected readonly state = asyncSetup(async (scope) => {
    const { t, locale } = useStoreI18n('components/Storefront/BlogPost', MESSAGES);
    const localePath = useLocalePath();
    const { blogAuthorUrl, blogCategoryUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const img = useMediaStreamImage();
    const { screens } = useImage().options;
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
      articleMaxWidth: ARTICLE_COLUMN_MAX_WIDTH,
      articleEnd: this.articleEnd,
    });
    await scope(() => useLikedBlogPost(blogPostId));
    // The store's own sections above and below the post (a promo banner, a
    // signup, a CTA): the published 'blog-post' page, whose anchor is the article.
    const { sections } = await scope(() => useBuilderSections('blog-post'));
    const { above, anchor, below } = scope(() => useSectionsAroundAnchor(() => sections(), 'blog-post'));
    const { sections: middleSections } = await scope(() => useBuilderSections('blog-post-middle'));
    const hasBeenUpdatedSincePublish = computed(() => {
      const post = blogPost();
      if (!post?.publishedAt || !post?.updatedAt) return false;

      const published = new Date(post.publishedAt).getTime();
      const updated = new Date(post.updatedAt).getTime();
      if (Number.isNaN(published) || Number.isNaN(updated)) return false;

      return updated - published > UPDATED_AFTER_PUBLISH_THRESHOLD_MS;
    });
    // The cover is cut to two shapes: 4:3 on a phone, 21:9 from `sm` up (the
    // frame's `aspect-*` classes), each cut by the media service at the store's
    // crop position. The browser picks the cut by its viewport through
    // `<picture>`; the HTML is the same for every visitor. Each cut is a
    // native `<source>`, and the `<img>` inside carries the alt text and the
    // placeholder an image that fails to load falls back to.
    //
    // `sizes` is the browser's own here. A phone's frame is the screen less the
    // container's gutter (`px-4`). From `sm` it is the container, the screen
    // less its gutter up to the store's page width (a theme setting,
    // `CONTAINER_MAP`), so the screen's width is claimed: never less than the
    // frame, and the media service serves no wider than the original. The
    // widths are steps of the media service's rendition ladder
    // (grooveshop-media-stream `RENDITION_WIDTHS`), which it serves as asked,
    // from a 1x phone to a 2x desktop (its widest rendition, 2048).
    const COVER_WIDE_MEDIA = `(min-width: ${screens.sm}px)`;
    const COVER_CUTS = [
      {
        frame: { width: 780, height: 585 },
        media: `not all and ${COVER_WIDE_MEDIA}`,
        sizes: 'calc(100vw - 2rem)',
        widths: [368, 464, 592, 752, 960, 1232],
      },
      {
        frame: { width: 1280, height: 549 },
        media: COVER_WIDE_MEDIA,
        sizes: '100vw',
        widths: [672, 848, 1088, 1232, 1392, 1760, 2048],
      },
    ] as const;
    const [PHONE_CUT] = COVER_CUTS;
    // An `<img>` that failed draws the placeholder; the sources would keep the
    // broken cut on screen, so they go with it.
    const coverFailed = signal(false);
    const coverSources = computed(() => {
      const path = blogPost()?.mainImagePath;
      if (!path || coverFailed()) return [];
      return COVER_CUTS.map(({ frame, media, sizes, widths }) => ({
        media,
        sizes,
        width: frame.width,
        height: frame.height,
        srcset: widths
          .map(
            (width) =>
              `${img(
                path,
                {
                  width,
                  height: Math.round((width * frame.height) / frame.width),
                  fit: 'cover',
                  position: coverPosition(),
                  background: 'transparent',
                },
                { provider: 'mediaStream' },
              )} ${width}w`,
          )
          .join(', '),
      }));
    });
    // The cover is the page's largest paint, so each cut is preloaded for the
    // screens that draw it: a screen downloads one.
    scope(() =>
      useHead({
        link: computed(() =>
          coverSources().map((source) => ({
            rel: 'preload' as const,
            as: 'image' as const,
            imagesrcset: source.srcset,
            imagesizes: source.sizes,
            media: source.media,
            fetchpriority: 'high' as const,
          })),
        ),
      }),
    );
    // The headings get anchors, and the table of contents links to them.
    const article = computed(() => anchorHeadings(blogPostBody()));
    const split = computed(() => (middleSections().length ? splitBlogArticle(article().html) : null));
    // What `page_contents` lists, in page order; the middle ones stand only where the article is split for them.
    scope(() => provideHeadingSections(() => [...above(), ...(split() ? middleSections() : []), ...below()]));
    // Home is the crumb's own. The category links to its page, and the post
    // is the current page — the last crumb always is (PageBreadcrumb), so
    // ending the trail on the category announced the category as this page.
    // A category with no name in this language is left out rather than
    // shown as an empty link.
    const breadcrumb = computed(() => {
      const category = blogPost()?.category;
      return [
        { label: t('breadcrumb.blog'), to: '/blog' },
        ...(category && blogPostCategoryName()
          ? [{ label: blogPostCategoryName(), to: blogCategoryUrl(category) }]
          : []),
        { label: blogPostTitle() },
      ];
    });
    // Where the page stands, for search engines, Home first as PageBreadcrumb draws it: said whether the store shows the trail or not.
    scope(() =>
      useSchemaOrg([
        defineBreadcrumb(
          computed(() => ({
            itemListElement: [
              { name: t('breadcrumb.items.index.label'), item: localePath('index') },
              ...breadcrumb().map((crumb) => ({
                name: crumb.label,
                item: crumb.to ? localePath(pathLocation(crumb.to)) : canonicalUrl(),
              })),
            ],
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
    // Merchant feature toggle — hides the comments-count button; the
    // comments section itself self-gates inside BlogPostComments.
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
      localePath,
      blogAuthorUrl,
      coverPosition,
      readingAids,
      listen,
      quizSignInOpen,
      blogPost,
      blogPostAuthor,
      blogAuthorFullName,
      blogPostTitle,
      blogPostLanguage,
      blogPostSeries,
      blogPostQuiz,
      relatedPosts,
      relatedPostsStatus,
      above,
      anchor,
      below,
      middleSections,
      hasBeenUpdatedSincePublish,
      PHONE_CUT,
      coverFailed,
      coverSources,
      article,
      split,
      breadcrumb,
      shareOptions,
      isSupported,
      startShare,
      blogCommentsEnabled,
      likeClicked,
      scrollToComments,
    };
  });
}
