import { Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { log } from '@core/log';
import { writableComputed } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSelect } from '@ui/select/select';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { ProductReviewDetail, ProductReview as ProductReviewType } from '@shared/openapi/types.gen';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductReview } from '@app/components/product/review';
import { ProductReviewsAnswer } from '@app/components/product/reviews/answer';
import { ProductReviewsStars } from '@app/components/product/reviews/stars';
import { ProductReviewsStatusBadge } from '@app/components/product/reviews/status-badge';
import { useApi } from '@app/composables/use-api';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { $api } from '@app/utils/api';
import { pageOfQuery } from '@app/utils/page-link';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './reviews.i18n';

const PAGE_SIZE = 10;

const ORDERINGS = { newest: '-createdAt', oldest: 'createdAt' } as const;

/**
 * The shopper's reviews, as the boards draw them: one row per review
 * with the product, the stars, where moderation stands, the comment and
 * the store's answer, and a way to edit it. No "write a review" prompts: Django has no list
 * of products waiting for one (PLAN B46).
 *
 * Editing opens the product page's own review sheet, with the review as
 * that page fetches it (`user-product-review`, the detail shape the sheet
 * takes) — one sheet for writing, editing and deleting everywhere; a
 * delete asks there before it happens. Newest or oldest first, and the
 * list pages through the URL.
 */
@Component({
  selector: 'app-storefront-account-reviews',
  imports: [
    AccountLoadError,
    AccountPageHeader,
    ImgWithFallback,
    ProductReview,
    ProductReviewsAnswer,
    ProductReviewsStars,
    ProductReviewsStatusBadge,
    UiAttrs,
    UiButton,
    UiLink,
    UiPagination,
    UiSelect,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './reviews.html',
})
export class StorefrontAccountReviews {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly extractTranslated = extractTranslated;
  protected readonly PAGE_SIZE = PAGE_SIZE;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/Storefront/Account/Reviews', MESSAGES);
    useHead({ title: () => t('title') });
    const route = useRoute();
    const localePath = useLocalePath();
    const { notify } = useApiError();
    const { user } = useUserSession();
    const { productUrl } = useUrls();
    const page = computed(() => pageOfQuery(route.query));
    const ordering = computed(
      () => Object.values(ORDERINGS).find((value) => value === route.query.ordering) ?? ORDERINGS.newest,
    );
    const orderingItems = computed(() =>
      Object.entries(ORDERINGS).map(([key, value]) => ({ value, label: t(`ordering.${key}`) })),
    );
    const orderingModel = writableComputed({
      get: () => ordering(),
      set: (value) =>
        navigateTo({
          query: { ...route.query, ordering: value === ORDERINGS.newest ? undefined : value, page: undefined },
        }),
    });
    const {
      data: reviews,
      status,
      refresh,
    } = await useApi(`/api/user/account/${user()?.id}/product-reviews`, {
      method: 'GET',
      query: { page, pageSize: PAGE_SIZE, ordering },
    });
    // The brief product carries its name already in the page's language
    // (Django answers in the `X-Language` it is sent).
    const productName = (review: ProductReviewType) => review.product.name ?? '';
    const editing = signal<ProductReviewDetail | null>(null);
    const editOpen = signal(false);
    const loadingEdit = signal<number | null>(null);
    async function edit(review: ProductReviewType) {
      if (loadingEdit() !== null) return;
      loadingEdit.set(review.id);
      try {
        editing.set(
          await $api<ProductReviewDetail>(`/api/products/reviews/${review.product.id}/user-product-review`, {
            method: 'GET',
          }),
        );
        editOpen.set(true);
      } catch (error) {
        log.error({ action: 'review:load', error });
        notify('Reviews:1', error, { title: t('load_error') });
      } finally {
        loadingEdit.set(null);
      }
    }
    async function onChanged() {
      editOpen.set(false);
      await refresh();
      // Deleting the last review of a page leaves that page empty (or, for
      // Django, out of range) while earlier pages still hold reviews: go back
      // to the last page that exists rather than say there are none.
      if (page() > 1 && !reviews()?.results.length) {
        const count = reviews()?.count;
        const last = Math.max(1, Math.min(page() - 1, count ? Math.ceil(count / PAGE_SIZE) : page() - 1));
        await navigateTo({ query: { ...route.query, page: last > 1 ? last : undefined } });
      }
    }
    const pageLink = (target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } });
    return {
      t,
      locale,
      route,
      localePath,
      productUrl,
      page,
      orderingItems,
      orderingModel,
      reviews,
      status,
      refresh,
      productName,
      editing,
      editOpen,
      loadingEdit,
      edit,
      onChanged,
      pageLink,
    };
  });
}
