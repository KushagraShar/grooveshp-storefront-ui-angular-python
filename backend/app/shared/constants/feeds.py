"""Where a store's feeds are served, each under `/<locale>` in every language but the default one."""

from typing import Final, Literal

type RssFeedKind = Literal["store", "blog"]

# `store`: blog posts and, with the catalogue, products. `blog`: posts only.
RSS_FEED_PATHS: Final[dict[RssFeedKind, str]] = {"store": "/rss.xml", "blog": "/blog/rss.xml"}

# The Google News sitemap of a store that publishes news: one document for all its languages.
NEWS_SITEMAP_PATH: Final = "/news-sitemap.xml"

# How long it is kept: a post leaves it by growing old, which no purge announces.
NEWS_SITEMAP_CACHE_SECONDS: Final = 5 * 60
