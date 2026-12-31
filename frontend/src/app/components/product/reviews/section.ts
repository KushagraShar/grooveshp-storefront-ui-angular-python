import { Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { onMounted, setup } from '@core/lifecycle';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute, useRouter } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { RedirectToURLs } from '@shared/constants/index';
import type {
  GetUserProductReviewResponse,
  ListProductReviewsResponse,
  ProductRetrieve,
  ProductReviewDetail,
} from '@shared/openapi/types.gen';
import { requestIdOf } from '@shared/utils/error';
import { ProductReview } from '@app/components/product/review';
import { useLazyApi } from '@app/composables/use-api';
import { useApiError } from '@app/composables/use-api-error';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useSignedInAt } from '@app/composables/use-signed-in';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserStore } from '@app/stores/user';
import { $api } from '@app/utils/api';
import { ProductReviewsList } from './list';
import { ProductReviewsOrigin } from './origin';
import { ProductReviewsOverview } from './overview';
import { MESSAGES } from './section.i18n';

const WRITE_REVIEW_HASH = '#write-review';

/**
 * The reviews of a product page, whatever store draws it: the summary
 * and the way to write one on one side, the reviews on the other, side
 * by side once the section itself is wide enough (a container query, so
 * it fits a full-width band and a narrower column alike) and stacked
 * below that.
 *
 * `id="reviews"` is what the rating beside the product's title links to.
 *
 * Under the heading, once there is a review to read, the page says whether
 * and how reviews come from people who bought the product
 * (`Product/Reviews/Origin`).
 *
 * `#write-review` is the link the delivery e-mails carry: it scrolls to the
 * summary and the way to write, opens the review sheet for a signed-in
 * shopper and sends a guest to sign in and back to the same fragment.
 *
 * A signed-in shopper writes (or edits) in the review sheet, mounted on
 * first use; a guest is sent to sign in and brought back here. The
 * parent owns the first page of reviews (it feeds Schema.org) and
 * refreshes it, and the product's average, when `changed` fires.
 */
@Component({
  selector: 'app-product-reviews-section',
  imports: [ProductReview, ProductReviewsList, ProductReviewsOrigin, ProductReviewsOverview, UiButton],
  host: { 'data-host': '' },
  templateUrl: './section.html',
})
export class ProductReviewsSection {
  /** What the section reads of the product page's: the summary's figures and which product a review is of. */
  readonly product =
    input.required<
      Pick<ProductRetrieve, 'id' | 'mainImagePath' | 'reviewAverage' | 'reviewCount' | 'ratingDistribution'>
    >();

  readonly productName = input.required<string>();
  readonly firstPage = input.required<ListProductReviewsResponse | null | undefined>();

  readonly changed = output<void>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Product/Reviews/Section', MESSAGES);
    const { notify } = useApiError();
    const { accountSession } = useUserStore();
    const route = useRoute();
    const localePath = useLocalePath();
    const { authLink } = useAuthLinks();
    const { user, loggedIn } = useUserSession();
    const { currentRoute } = useRouter();
    // The page as it opened: the link of an email moves nobody who has gone on to another.
    const signedIn = useSignedInAt(currentRoute());
    const reviewsEnabled = useStoreFeature('productReviews');
    const headingId = useId();
    const ownReviewUrl = `/api/products/reviews/${this.product().id}/user-product-review`;
    // User-specific data: client-side only.
    const {
      data: userProductReview,
      status: reviewStatus,
      refresh: refreshUserProductReview,
    } = useLazyApi<GetUserProductReviewResponse>(ownReviewUrl, {
      key: `productReviews${this.product().id}${user()?.id}`,
      method: 'GET',
      // A store with reviews off has no review of the shopper to show.
      enabled: () => loggedIn() && reviewsEnabled(),
      server: false,
    });
    // `enabled` only blocks a request, it never starts one: a product page is
    // served from a cache that knows no shopper, so the session can arrive after
    // setup, and the review the shopper wrote must be fetched then.
    watch(loggedIn, (signedIn) => {
      if (signedIn) void refreshUserProductReview();
      else {
        sheetReview.set(undefined);
        userProductReview.set(undefined);
      }
    });
    const userHadReviewed = computed(() => !!userProductReview());
    const sheetMounted = signal(false);
    const sheetOpen = signal(false);
    const opening = signal(false);
    /** The sheet's own copy, which an answer to the page's request, still on its way, cannot replace. */
    const sheetReview = signal<ProductReviewDetail | undefined>(undefined);
    const busy = computed(() => opening() || reviewStatus() === 'pending');
    /**
     * The sheet opens on the review as Django has it now: the page may have been
     * open for long, and what the shopper asked for on another page (to be told of
     * an answer, or no more emails) must not be undone by an edit made here.
     */
    async function openSheet() {
      if (opening()) return;
      opening.set(true);
      const askedIn = accountSession();
      try {
        const review = await $api<GetUserProductReviewResponse>(ownReviewUrl, { method: 'GET' });
        if (accountSession() !== askedIn) return;
        sheetReview.set(review ?? undefined);
        sheetMounted.set(true);
        sheetOpen.set(true);
      } catch (error) {
        log.error({ action: 'review:load', error, requestId: requestIdOf(error) });
        notify('review:load', error, { title: t('load_error') });
      } finally {
        opening.set(false);
      }
    }
    const onReviewChanged = async () => {
      await refreshUserProductReview();
      this.changed.emit();
    };
    /** Sign in, then come back to this page at `hash` (`useAuthLinks().authLink`). */
    const signInThenTo = (hash: string) => localePath(authLink(RedirectToURLs.LOGIN_URL, { hash }));
    /** A guest is sent to sign in, and brought back to the reviews. */
    const signInToReview = computed(() => signInThenTo('#reviews'));
    onMounted(() => {
      if (route.hash !== WRITE_REVIEW_HASH || !reviewsEnabled()) return;
      signedIn()
        .then(async (member) => {
          if (member) await openSheet();
          else if (member === false) await navigateTo(signInThenTo(WRITE_REVIEW_HASH));
        })
        .catch(() => {});
    });
    return {
      t,
      loggedIn,
      headingId,
      userHadReviewed,
      sheetMounted,
      sheetOpen,
      sheetReview,
      busy,
      openSheet,
      onReviewChanged,
      signInToReview,
    };
  });
}
