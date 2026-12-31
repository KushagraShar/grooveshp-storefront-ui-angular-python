import { useApp } from '@core/app-context';
import { useAsyncData } from '@core/async-data';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useUserSession } from '@core/session';
import type {
  CustomerLoyaltySummary,
  LoyaltyTier,
  PaginatedPointsTransactionList,
  ProductPoints,
  ReadingStreak,
  ReferralSummary,
} from '@shared/openapi/types.gen';
import { $api } from '@app/utils/api';
import { buildLoyaltyTransactionsQuery } from '@app/utils/loyalty';
import type { LoyaltyTransactionsParams } from '@app/utils/loyalty';
import { serverRenderCachedData } from '@app/utils/server-render-cached-data';
import { useLazyApi, useRequestApi } from './use-api';
import { useStoreFeature } from './use-store-feature';

/**
 * The key of the summary's data, one per language: Django names the tiers and
 * the reading badge in the request's. The sign-out drops every language's
 * (`app/plugins/auth.ts`).
 */
export const loyaltySummaryKey = (locale: string) => `loyalty-summary-${locale}`;

/**
 * Composable for loyalty points API interactions
 *
 * Uses useAsyncData for SSR-safe data fetching with automatic caching,
 * deduplication, and payload forwarding from server to client.
 *
 * Provides centralized access to loyalty summary, transactions, redemption,
 * product points preview, tiers list and the daily reading reward's writes (the
 * programme's figures are `useLoyaltySettings`).
 *
 * Nothing is requested on a store without the `loyalty` feature: every
 * fetch here passes it as `enabled`, so a caller that renders behind its
 * own gate (or forgets one) can never ask. Django refuses a store's
 * loyalty API with the feature off (`feature_gate:refused`, which pages
 * the team), and the data is `undefined`, as every reader already
 * treats an unconfigured programme.
 */
export const useLoyalty = () => {
  // Forwards the browser's cookie during SSR, so calls to our own
  // /api/loyalty/* routes carry the session: without it they land anonymously
  // and Django replies 401.
  const requestFetch = useRequestApi();
  const loyaltyOn = useStoreFeature('loyalty');
  const { loggedIn } = useUserSession();
  const { $i18n } = useApp();

  /**
   * Fetch the signed-in shopper's loyalty summary (balance, level, tier,
   * XP progress)
   *
   * Uses useAsyncData for SSR support and automatic caching. A visitor who
   * is not signed in has no summary (Django answers 401), so none is asked
   * for: the data stays `undefined`, as every reader treats an unconfigured
   * programme.
   */
  const fetchSummary = () => {
    const ask = () => loyaltyOn() && loggedIn();
    return useAsyncData<CustomerLoyaltySummary>(
      () => loyaltySummaryKey($i18n.locale()),
      () =>
        requestFetch<CustomerLoyaltySummary>('/api/loyalty/summary', {
          method: 'GET',
        }),
      // `enabled` blocks a fetch but never starts one when it turns
      // true; the watch does (a sign-in on the same page). Several parts of
      // one page read this key: one request between them.
      { enabled: ask, watch: [ask], dedupe: 'defer', ...serverRenderCachedData() },
    );
  };

  /**
   * Fetch the user's loyalty transaction history with optional filters
   *
   * Accepts a reactive ref/computed/getter so filters and pagination
   * automatically trigger a re-fetch via useAsyncData's watch option.
   *
   * @param params - Optional reactive filter parameters
   * @param params.page - Page number for pagination
   * @param params.transactionType - Filter by transaction type (EARN, REDEEM, EXPIRE, ADJUST, BONUS)
   * @param params.dateFrom - Filter transactions from this date (ISO format)
   * @param params.dateTo - Filter transactions to this date (ISO format)
   */
  const fetchTransactions = (params?: MaybeSignal<LoyaltyTransactionsParams>) => {
    return useAsyncData<PaginatedPointsTransactionList>(
      'loyalty-transactions',
      // Resolve reactive params inside the fetch function so each
      // execution reads the latest values
      () =>
        requestFetch<PaginatedPointsTransactionList>('/api/loyalty/transactions', {
          method: 'GET',
          query: buildLoyaltyTransactionsQuery(toValue(params)),
        }),
      {
        enabled: loyaltyOn,
        watch: [() => toValue(params)],
      },
    );
  };

  /**
   * Fetch potential loyalty points for a specific product
   *
   * Uses useAsyncData with product-specific cache key.
   * Errors are logged but don't throw (silent failure for non-critical feature).
   *
   * @param productId - The product ID
   * @param enabled - The caller's own condition (a signed-in shopper),
   *   on top of the store's loyalty feature
   */
  const fetchProductPoints = (productId: number, enabled: MaybeSignal<boolean>) => {
    const ask = () => loyaltyOn() && toValue(enabled);
    return useAsyncData<ProductPoints>(
      `loyalty-product-points-${productId}`,
      () =>
        requestFetch<ProductPoints>(`/api/loyalty/product/${productId}/points`, {
          method: 'GET',
        }),
      // `enabled` blocks a fetch but never starts one when it turns
      // true; the watch does.
      { enabled: ask, watch: [ask] },
    );
  };

  /**
   * The points each product earns the signed-in shopper, all asked in ONE
   * request: the cart's total follows its lines as they change, so this
   * is a plain request rather than keyed async data. Django leaves out a
   * product that no longer exists, which then earns nothing; a failed
   * request rejects, for the caller to show no total rather than a wrong
   * one.
   *
   * @param productIds - Distinct product ids
   */
  const fetchPointsPerProduct = async (productIds: readonly number[]): Promise<Map<number, number>> => {
    if (!loyaltyOn() || productIds.length === 0) return new Map();

    const points = await requestFetch<ProductPoints[]>('/api/loyalty/product/points', {
      method: 'GET',
      query: { productIds: productIds.join(',') },
    });
    return new Map(points.map((row) => [row.productId, row.potentialPoints]));
  };

  /**
   * Fetch all loyalty tiers
   *
   * Uses useAsyncData for SSR support and automatic caching.
   */
  const fetchTiers = () => {
    return useAsyncData<LoyaltyTier[]>(
      'loyalty-tiers',
      () =>
        requestFetch<LoyaltyTier[]>('/api/loyalty/tiers', {
          method: 'GET',
        }),
      { enabled: loyaltyOn },
    );
  };

  /**
   * The signed-in shopper's referral code, share link and what it has earned.
   *
   * Asked in the browser only: whether the store pays for referrals is read
   * from its settings, which the server is still fetching when this runs.
   *
   * @param paying - Whether the store pays for referrals (`referralTerms`)
   */
  const fetchReferral = (paying: MaybeSignal<boolean>) => {
    const ask = () => loyaltyOn() && loggedIn() && toValue(paying);
    return useLazyApi<ReferralSummary>('/api/loyalty/referral', {
      key: 'loyalty-referral',
      method: 'GET',
      server: false,
      // `enabled` blocks a fetch but never starts one when it turns true; the
      // watch does, without a second request for one already on its way.
      enabled: ask,
      watch: [ask],
      dedupe: 'defer',
    });
  };

  /**
   * Tells the store that the signed-in shopper has read an article today
   * (`useReadingStreak` decides when to). Rejects on a failure.
   */
  const reportReadingDay = async (): Promise<void> => {
    if (!loyaltyOn()) return;
    await $api('/api/loyalty/streak/read', { method: 'POST' });
  };

  /**
   * Shows the reading badge beside the shopper's comments, or hides it.
   * Answers their streak as it is then, and `undefined` without the feature.
   * Rejects on a failure.
   */
  const setReadingBadge = async (showBadge: boolean): Promise<ReadingStreak | undefined> => {
    if (!loyaltyOn()) return;
    return await $api<ReadingStreak>('/api/loyalty/streak/badge', {
      method: 'PUT',
      body: { showBadge },
    });
  };

  return {
    // The daily reading reward's two writes
    reportReadingDay,
    setReadingBadge,

    // Data fetching methods (return useAsyncData results)
    fetchReferral,
    fetchSummary,
    fetchTransactions,
    fetchTiers,
    fetchProductPoints,
    fetchPointsPerProduct,
  };
};
