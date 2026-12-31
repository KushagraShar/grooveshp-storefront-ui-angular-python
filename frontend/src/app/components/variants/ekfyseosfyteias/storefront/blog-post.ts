import { Component, computed, input, signal, viewChild, ViewEncapsulation } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useShare } from '@core/browser';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { defineBreadcrumb, useSchemaOrg } from '@core/schema-org';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { ARTICLE_COLUMN_MAX_WIDTH, hasFaqAccordion } from '@shared/utils/html';
import { AccountLoginFormModal } from '@app/components/account/login/form-modal';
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
import { VariantsEkfyseosfyteiasBlogBreadcrumb } from '@app/components/variants/ekfyseosfyteias/blog/breadcrumb';
import { VariantsEkfyseosfyteiasBlogProse } from '@app/components/variants/ekfyseosfyteias/blog/prose';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useBlogPostPage } from '@app/composables/use-blog-post-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useSectionsAroundAnchor } from '@app/composables/use-page-anchor';
import { provideHeadingSections } from '@app/composables/use-page-section-placement';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useUrls } from '@app/composables/use-urls';
import { splitBlogArticle } from '@app/utils/blog-headings';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './blog-post.i18n';

const CARD_FOCUS = `
  focus-visible:outline-3 focus-visible:outline-offset-3
  focus-visible:outline-(color:--fy-focus)
`;

@Component({
  selector: 'app-variants-ekfyseosfyteias-storefront-blog-post',
  imports: [
    AccountLoginFormModal,
    BlogLevel,
    BlogListen,
    BlogQuiz,
    BlogReadingAids,
    BlogSeriesNext,
    BlogSeriesPlace,
    ImgWithFallback,
    LinkTo,
    PageSectionAnchorMark,
    PageSectionStack,
    PageTrail,
    ShareLinks,
    ShopTime,
    UiButton,
    UiSkeleton,
    UiSlot,
    VariantsEkfyseosfyteiasBlogBreadcrumb,
    VariantsEkfyseosfyteiasBlogProse,
  ],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  providers: [ContextNode],
  templateUrl: './blog-post.html',
})
export class VariantsEkfyseosfyteiasStorefrontBlogPost {
  readonly postId = input.required<number>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly hasFaqAccordion = hasFaqAccordion;

  protected readonly mounted = useMounted();

  protected readonly CARD_FOCUS = CARD_FOCUS;

  private readonly articleTitleRef = viewChild<ElementRef<HTMLElement>>('articleTitleRef');
  protected readonly articleTitle = computed(() => this.articleTitleRef()?.nativeElement ?? null);
  private readonly articleBodyRef = viewChild<ElementRef<HTMLElement>>('articleBodyRef');
  protected readonly articleBody = computed(() => this.articleBodyRef()?.nativeElement ?? null);
  private readonly articleEndRef = viewChild<ElementRef<HTMLElement>>('articleEndRef');
  private readonly articleEnd = computed(() => this.articleEndRef()?.nativeElement ?? null);

  protected readonly state = asyncSetup(async (scope) => {
    const { t, locale } = useStoreI18n('components/variants/ekfyseosfyteias/Storefront/BlogPost', MESSAGES);
    const localePath = useLocalePath();
    const { blogPostUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const readingAids = useStorePreference('blogReadingAids');
    const listen = useStorePreference('blogListen');
    /** The sign-in a guest may open from the finished quiz. */
    const quizSignInOpen = signal(false);
    const {
      canonicalUrl,
      blogPost,
      blogPostCategoryName,
      blogPostTitle,
      blogPostSubtitle,
      blogPostBody,
      blogPostLanguage,
      blogPostSeries,
      blogPostQuiz,
      relatedPosts,
    } = await useBlogPostPage({
      postId: this.postId(),
      articleMaxWidth: ARTICLE_COLUMN_MAX_WIDTH,
      articleEnd: this.articleEnd,
    });
    const { sections, trail } = await scope(() => useBuilderSections('blog-post'));
    const { above, anchor, below } = scope(() => useSectionsAroundAnchor(() => sections(), 'blog-post'));
    const { sections: middleSections } = await scope(() => useBuilderSections('blog-post-middle'));
    const split = computed(() => (middleSections().length ? splitBlogArticle(blogPostBody()) : null));
    // What `page_contents` lists, in page order; the middle ones stand only where the article is split for them.
    scope(() => provideHeadingSections(() => [...above(), ...(split() ? middleSections() : []), ...below()]));
    const breadcrumb = computed(() => [
      { label: t('breadcrumb.home'), to: 'index' as const },
      { label: t('breadcrumb.activities'), to: 'blog' as const },
      { label: blogPostTitle() },
    ]);
    // It stands inside the article, which a section above it is drawn before.
    trail.crumbs.set(() => ({ component: VariantsEkfyseosfyteiasBlogBreadcrumb, props: { items: breadcrumb() } }));
    // Where the page stands, for search engines: said whether the store shows the trail or not.
    scope(() =>
      useSchemaOrg([
        defineBreadcrumb(
          computed(() => ({
            itemListElement: breadcrumb().map((crumb) => ({
              name: crumb.label,
              item: crumb.to ? localePath(crumb.to) : canonicalUrl(),
            })),
          })),
        ),
      ]),
    );
    const related = computed(() => {
      const post = relatedPosts()?.[0];
      return post
        ? {
            url: localePath({ path: blogPostUrl(post.id, post.slug) }),
            title: extractTranslated(post, 'title', locale()) ?? '',
            image: post.mainImagePath,
          }
        : undefined;
    });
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
    return {
      t,
      locale,
      localePath,
      coverPosition,
      readingAids,
      listen,
      quizSignInOpen,
      blogPost,
      blogPostCategoryName,
      blogPostTitle,
      blogPostSubtitle,
      blogPostBody,
      blogPostLanguage,
      blogPostSeries,
      blogPostQuiz,
      above,
      anchor,
      below,
      middleSections,
      split,
      breadcrumb,
      related,
      shareOptions,
      isSupported,
      startShare,
    };
  });
}
