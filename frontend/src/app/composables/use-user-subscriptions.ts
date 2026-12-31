import { useApp } from '@core/app-context';
import { refreshNuxtData, useAsyncData } from '@core/async-data';
import { useToast } from '@ui/toast/use-toast';
import type { UserSubscription } from '@shared/openapi/types.gen';
import { useRequestApi } from './use-api';
import { useApiError } from './use-api-error';

/**
 * Composable for user subscriptions API interactions
 *
 * Uses useAsyncData for SSR-safe data fetching with automatic caching,
 * deduplication, and payload forwarding from server to client.
 *
 * Provides access to user subscriptions with mutation operations for
 * subscribing and unsubscribing.
 */
export function useUserSubscriptions() {
  const toast = useToast();
  const { notify } = useApiError();
  const { $i18n } = useApp();
  const t = $i18n.t.bind($i18n);

  // The request-bound fetch forwards the browser's cookie during SSR. Taken
  // here, in setup scope, not past an await.
  const requestFetch = useRequestApi();

  /**
   * Fetch user subscriptions
   *
   * Uses useAsyncData for SSR support and automatic caching.
   * Returns the complete AsyncData result with data, status, error, and refresh.
   */
  const fetchSubscriptions = () => {
    // Forwards the browser's cookie during SSR, so the call to
    // /api/subscriptions/user carries the session. See
    // useSubscriptionTopics.fetchTopics.
    return useAsyncData<UserSubscription[]>('subscription:user:list', async () => {
      const response = await requestFetch('/api/subscriptions/user', {
        method: 'GET',
      });
      return response?.results || [];
    });
  };

  /**
   * Subscribe to a topic, through Django's topic action: it applies the
   * topic's confirmation rule and re-arms an UNSUBSCRIBED or BOUNCED
   * subscription, where creating a row bypassed the first and collided
   * with the second. A topic that asks for confirmation answers PENDING —
   * the shopper has an email to click, and the toast says so.
   *
   * @param topicId - ID of the topic to subscribe to
   * @returns The subscription, ACTIVE or PENDING
   */
  const subscribe = async (topicId: number) => {
    try {
      const response = await requestFetch(`/api/subscriptions/topics/${topicId}/subscribe`, {
        method: 'POST',
      });

      // Invalidate caches to refresh UI
      await Promise.all([refreshNuxtData('subscription:user:list'), refreshNuxtData('subscription:topics:list')]);

      const outcome = response?.status === 'PENDING' ? 'pending' : 'success';
      toast.add({
        title: t(`subscription_notifications.subscribe.${outcome}_title`),
        description: t(`subscription_notifications.subscribe.${outcome}_description`),
        color: 'success',
      });

      return response;
    } catch (err) {
      // A refusal usually means the list was stale (another tab, an
      // email's confirmation link): read it again so the switch shows
      // what is true rather than what was asked.
      await refreshNuxtData('subscription:user:list');
      notify('subscription:subscribe', err, {
        title: t('subscription_notifications.subscribe.error_title'),
        fallback: t('subscription_notifications.subscribe.error_description'),
      });
      throw err;
    }
  };

  /**
   * Unsubscribe from a topic
   *
   * Deletes a subscription and invalidates related caches to ensure
   * the UI reflects the updated subscription state.
   *
   * @param subscriptionId - ID of the subscription to delete
   */
  const unsubscribe = async (subscriptionId: number) => {
    try {
      await requestFetch(`/api/subscriptions/user/${subscriptionId}`, {
        method: 'DELETE',
      });

      // Invalidate caches to refresh UI
      await Promise.all([refreshNuxtData('subscription:user:list'), refreshNuxtData('subscription:topics:list')]);

      toast.add({
        title: t('subscription_notifications.unsubscribe.success_title'),
        description: t('subscription_notifications.unsubscribe.success_description'),
        color: 'success',
      });
    } catch (err) {
      // A refusal usually means the list was stale (another tab, an
      // email's confirmation link): read it again so the switch shows
      // what is true rather than what was asked.
      await refreshNuxtData('subscription:user:list');
      notify('subscription:unsubscribe', err, {
        title: t('subscription_notifications.unsubscribe.error_title'),
        fallback: t('subscription_notifications.unsubscribe.error_description'),
      });
      throw err;
    }
  };

  /**
   * Whether the shopper's subscription to a topic stands: ACTIVE, or
   * PENDING their confirmation. An UNSUBSCRIBED (an email's unsubscribe
   * link) or BOUNCED row is kept by Django but is no subscription.
   */
  const isSubscribed = (subscriptions: UserSubscription[] | null, topicId: number) => {
    return (
      subscriptions?.some((sub) => sub.topic === topicId && (sub.status === 'ACTIVE' || sub.status === 'PENDING')) ||
      false
    );
  };

  /**
   * Helper function to get subscription by topic ID
   *
   * @param subscriptions - Array of user subscriptions
   * @param topicId - Topic ID to find
   * @returns The matching subscription or undefined
   */
  const getSubscriptionByTopicId = (subscriptions: UserSubscription[] | null, topicId: number) => {
    return subscriptions?.find((sub) => sub.topic === topicId);
  };

  return {
    fetchSubscriptions,
    subscribe,
    unsubscribe,
    isSubscribed,
    getSubscriptionByTopicId,
  };
}
