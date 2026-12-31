/**
 * The store's RSS feeds and where each is served: `/rss.xml` (blog posts
 * and, with the catalogue, products) and `/blog/rss.xml` (posts only), in
 * the default language; under `/<locale>` in each other language a store
 * serves. Read by the autodiscovery links (`setupPageHeader`); the backend
 * serves them (`backend/app/routes/documents/feeds.py`).
 */
export const RSS_FEED_PATHS = {
  store: '/rss.xml',
  blog: '/blog/rss.xml',
} as const;

export type RssFeedKind = keyof typeof RSS_FEED_PATHS;

/**
 * Where a store that publishes news serves its Google News sitemap
 * (`backend/app/routes/documents/sitemaps.py`): one document for all its
 * languages. The backend names it in `robots.txt`
 * (`backend/app/routes/documents/robots.py`).
 */
export const NEWS_SITEMAP_PATH = '/news-sitemap.xml';

/** The longest a news sitemap is kept when no purge reaches it. */
export const NEWS_SITEMAP_CACHE_SECONDS = 5 * 60;
