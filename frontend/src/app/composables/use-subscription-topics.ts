import { useAsyncData } from '@core/async-data';
import type { SubscriptionTopic } from '@shared/openapi/types.gen';
import { useRequestApi } from './use-api';

/**
 * Composable for subscription topics API interactions
 *
 * Uses useAsyncData for SSR-safe data fetching with automatic caching,
 * deduplication, and payload forwarding from server to client.
 *
 * Provides access to subscription topics with helper methods for filtering
 * and grouping by category.
 */
export function useSubscriptionTopics() {
  // The request-bound fetch forwards the browser's cookie during SSR. Taken
  // here, in setup scope, not past an await.
  const requestFetch = useRequestApi();

  /**
   * Fetch all subscription topics
   *
   * Uses useAsyncData for SSR support and automatic caching.
   * Returns the complete AsyncData result with data, status, error, and refresh.
   */
  const fetchTopics = () => {
    // The forwarded cookie is what lets the server-side call carry the session;
    // without it the request lands anonymously and is answered 401 even though
    // the browser is logged in.
    return useAsyncData<SubscriptionTopic[]>('subscription:topics:list', async () => {
      const response = await requestFetch('/api/subscriptions/topics', {
        method: 'GET',
      });
      return response?.results || [];
    });
  };

  /**
   * Helper function to get a topic by ID from a topics array
   *
   * @param topics - Array of subscription topics
   * @param id - Topic ID to find
   * @returns The matching topic or undefined
   */
  const getTopicById = (topics: SubscriptionTopic[] | null, id: number) => {
    return topics?.find((topic) => topic.id === id);
  };

  /**
   * Helper function to group topics by category
   *
   * @param topics - Array of subscription topics
   * @returns Object with categories as keys and topic arrays as values
   */
  const groupByCategory = (topics: SubscriptionTopic[] | null | undefined) => {
    const grouped: Record<string, SubscriptionTopic[]> = {};

    if (!topics) {
      return grouped;
    }

    topics.forEach((topic) => {
      const category = topic.category || 'OTHER';
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(topic);
    });

    return grouped;
  };

  return {
    fetchTopics,
    getTopicById,
    groupByCategory,
  };
}
