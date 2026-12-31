import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import { BlogLevel } from '@app/components/blog/level';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { PageTrail } from '@app/components/page/trail';
import { Pagination } from '@app/components/pagination/pagination';
import { ShopTime } from '@app/components/shop-time';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { VariantsEkfyseosfyteiasBlogBreadcrumb } from '@app/components/variants/ekfyseosfyteias/blog/breadcrumb';
import { VariantsEkfyseosfyteiasBlogLink } from '@app/components/variants/ekfyseosfyteias/blog/link';
import { VariantsEkfyseosfyteiasBlogSeal } from '@app/components/variants/ekfyseosfyteias/blog/seal';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useBlogListing } from '@app/composables/use-blog-listing';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './blog-index.i18n';

/**
 * «Δράσεις»: the co-op's blog, presented as its activities.
 *
 * The data is the platform index's, unchanged (`useBlogListing`: the same
 * request, key, URL filters and pagination), so only the drawing
 * differs: category chips and a live count between two dashed rules, the
 * first post of the page as a featured card, the rest as a card grid. A
 * post with no photograph becomes a sage card with the co-op's seal. There
 * are no like, comment or share counters. The breadcrumb is in the drawing's
 * own header, so the page gives its frame none.
 */
// Ten fit the grid: the featured card, then three rows of three.
const PAGE_SIZE = 10;

const CHIP = `
  inline-flex min-h-11 items-center rounded-full border-2 px-[18px] text-[15px]
  font-semibold
  focus-visible:outline-3 focus-visible:outline-offset-3
  focus-visible:outline-(color:--fy-focus)
`;

const CHIP_ON = 'border-(color:--fy-text) bg-(--fy-text) text-(--fy-ground)';

const CHIP_OFF = `
  border-(color:--fy-text-muted) text-(--fy-text)
  hover:bg-(--fy-raised)
`;

@Component({
  selector: 'app-variants-ekfyseosfyteias-storefront-blog-index',
  imports: [
    BlogLevel,
    ImgWithFallback,
    LinkTo,
    PageTrail,
    Pagination,
    ShopTime,
    StorefrontAnchoredPage,
    UiPrimitive,
    UiSlot,
    VariantsEkfyseosfyteiasBlogBreadcrumb,
    VariantsEkfyseosfyteiasBlogLink,
    VariantsEkfyseosfyteiasBlogSeal,
  ],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  providers: [ContextNode],
  templateUrl: './blog-index.html',
})
export class VariantsEkfyseosfyteiasStorefrontBlogIndex {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly PaginationTypeEnum = PaginationTypeEnum;
  protected readonly CHIP = CHIP;
  protected readonly CHIP_ON = CHIP_ON;
  protected readonly CHIP_OFF = CHIP_OFF;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/variants/ekfyseosfyteias/Storefront/BlogIndex', MESSAGES);
    const { blogPostUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const localePath = useLocalePath();
    useSeoMeta({
      description: t('description'),
      ogDescription: t('description'),
    });
    useHead({
      title: t('title'),
    });
    const [
      { posts, status, pagination, categoryNames, pills, allPill, unfilteredTo, isFiltered, isFirstPage },
      { page, sections, trail },
    ] = await Promise.all([
      useBlogListing({
        paginationType: PaginationTypeEnum.PAGE_NUMBER,
        pageSize: PAGE_SIZE,
        defaultOrdering: '-publishedAt',
      }),
      useBuilderPage('blog'),
    ]);
    const breadcrumb = computed(() => [{ label: t('breadcrumb.home'), to: 'index' as const }, { label: t('title') }]);
    // It stands inside the list's own drawing, which a section above it is drawn before.
    trail.crumbs.set(() => ({ component: VariantsEkfyseosfyteiasBlogBreadcrumb, props: { items: breadcrumb() } }));
    const cards = computed(() =>
      (posts()?.results ?? []).map((post) => ({
        id: post.id,
        url: localePath({ path: blogPostUrl(post.id, post.slug) }),
        title: extractTranslated(post, 'title', locale()) ?? '',
        excerpt: extractTranslated(post, 'subtitle', locale()) ?? '',
        image: post.mainImagePath,
        category: categoryNames().get(post.category),
        publishedAt: post.publishedAt,
        level: post.level,
      })),
    );
    const featured = computed(() => (isFirstPage() ? cards()[0] : undefined));
    const rest = computed(() => (featured() ? cards().slice(1) : cards()));
    const total = computed(() => pagination()?.count ?? 0);
    return {
      t,
      locale,
      coverPosition,
      status,
      pagination,
      pills,
      allPill,
      unfilteredTo,
      isFiltered,
      page,
      sections,
      breadcrumb,
      cards,
      featured,
      rest,
      total,
    };
  });
}
