import type { Type } from '@angular/core';
import { asyncComponent } from '@core/lazy-component';
import type { ComponentLoader } from '@core/lazy-component';
import type { AnchoredPageType } from '@shared/utils/static-layout-routes';
import { lazyComponent } from './async-component';

/**
 * Page-builder section registry.
 *
 * Keys are Django ``ComponentType`` values, optionally suffixed
 * ``:<page-type>`` for the drawing one page has of its own, and
 * ``@<tenant-schema>`` for tenant-specific VARIANTS — ordinary
 * shared-bundle components under ``page-section/variants/<schema>/``,
 * registered here under the suffixed key. ``lazyComponent``
 * makes every entry its own lazy chunk, so a tenant never downloads
 * another tenant's variant (or any section its layout doesn't use).
 *
 * When a section that the server drew goes live, recorded on the entry
 * (``page-section/body.ts`` goes by it):
 *
 * - ``eagerSection`` — heroes, the LCP / above-the-fold content, which
 *   should not defer hydration, and the pages' anchors.
 * - ``lazySection`` — as it comes near the screen: a page-builder page
 *   renders many sections but the visitor sees one screenful.
 * - ``idleSection`` — once the browser is idle, for sections whose SSR output
 *   can be empty (client-only data): there is nothing to see them by.
 */
const eagerSection = (loader: ComponentLoader) => lazyComponent(loader);
const lazySection = (loader: ComponentLoader) => lazyComponent(loader, { goesLive: 'visible' });
const idleSection = (loader: ComponentLoader) => lazyComponent(loader, { goesLive: 'idle' });

export const componentRegistry: Record<string, Type<unknown>> = {
  hero_banner: eagerSection(() =>
    import('@app/components/page-section/hero-banner').then((m) => m.PageSectionHeroBanner),
  ),
  hero_carousel: eagerSection(() =>
    import('@app/components/page-section/hero-slides').then((m) => m.PageSectionHeroSlides),
  ),
  hero_showcase: eagerSection(() =>
    import('@app/components/page-section/hero-showcase').then((m) => m.PageSectionHeroShowcase),
  ),
  products_slider: lazySection(() =>
    import('@app/components/page-section/products-slider').then((m) => m.PageSectionProductsSlider),
  ),
  products_grid: lazySection(() =>
    import('@app/components/page-section/products-grid').then((m) => m.PageSectionProductsGrid),
  ),
  featured_products: lazySection(() =>
    import('@app/components/page-section/products-grid').then((m) => m.PageSectionProductsGrid),
  ),
  product_categories: lazySection(() =>
    import('@app/components/page-section/product-categories').then((m) => m.PageSectionProductCategories),
  ),
  blog_categories: lazySection(() =>
    import('@app/components/page-section/blog-categories').then((m) => m.PageSectionBlogCategories),
  ),
  blog_posts_carousel: lazySection(() =>
    import('@app/components/page-section/blog-posts-carousel').then((m) => m.PageSectionBlogPostsCarousel),
  ),
  // One band, two section types, the list with the design's own cards. The
  // paginated list belongs to `/blog`, where the route query it reads
  // actually means something.
  blog_posts_grid: lazySection(() =>
    import('@app/components/page-section/blog-posts').then((m) => m.PageSectionBlogPosts),
  ),
  blog_posts_list: lazySection(() =>
    import('@app/components/page-section/blog-posts-list').then((m) => m.PageSectionBlogPostsList),
  ),
  // SSR renders nothing (history lives in localStorage) — see idleSection.
  recently_viewed: idleSection(() =>
    import('@app/components/page-section/recently-viewed').then((m) => m.PageSectionRecentlyViewed),
  ),
  rich_text: lazySection(() => import('@app/components/page-section/rich-text').then((m) => m.PageSectionRichText)),
  cta_banner: lazySection(() => import('@app/components/page-section/cta-banner').then((m) => m.PageSectionCtaBanner)),
  newsletter_signup: lazySection(() =>
    import('@app/components/page-section/newsletter-signup').then((m) => m.PageSectionNewsletterSignup),
  ),
  testimonials: lazySection(() =>
    import('@app/components/page-section/testimonials').then((m) => m.PageSectionTestimonials),
  ),
  spacer: lazySection(() => import('@app/components/page-section/spacer').then((m) => m.PageSectionSpacer)),
  divider: lazySection(() => import('@app/components/page-section/divider').then((m) => m.PageSectionDivider)),
  loyalty_hero: lazySection(() =>
    import('@app/components/page-section/loyalty-hero').then((m) => m.PageSectionLoyaltyHero),
  ),
  search_bar: lazySection(() => import('@app/components/page-section/search-bar').then((m) => m.PageSectionSearchBar)),
  business_hours: lazySection(() =>
    import('@app/components/page-section/business-hours').then((m) => m.PageSectionBusinessHours),
  ),
  location_map: lazySection(() =>
    import('@app/components/page-section/location-map').then((m) => m.PageSectionLocationMap),
  ),
  features_grid: lazySection(() =>
    import('@app/components/page-section/features-grid').then((m) => m.PageSectionFeaturesGrid),
  ),
  media_text: lazySection(() => import('@app/components/page-section/media-text').then((m) => m.PageSectionMediaText)),
  image_gallery: lazySection(() =>
    import('@app/components/page-section/image-gallery').then((m) => m.PageSectionImageGallery),
  ),
  story_timeline: lazySection(() =>
    import('@app/components/page-section/story-timeline').then((m) => m.PageSectionStoryTimeline),
  ),
  faq: lazySection(() => import('@app/components/page-section/faq').then((m) => m.PageSectionFaq)),
  // Shop bands. `trust_badges` and `stats_strip` render from their
  // own props; `offers_preview` reads live promotions and renders
  // nothing between campaigns.
  trust_badges: lazySection(() =>
    import('@app/components/page-section/trust-badges').then((m) => m.PageSectionTrustBadges),
  ),
  offers_preview: lazySection(() =>
    import('@app/components/page-section/offers-preview').then((m) => m.PageSectionOffersPreview),
  ),
  stats_strip: lazySection(() =>
    import('@app/components/page-section/stats-strip').then((m) => m.PageSectionStatsStrip),
  ),
  // Reads the store's shipping, payment and return facts; renders nothing
  // when the store has published none.
  store_assurances: lazySection(() =>
    import('@app/components/page-section/store-assurances').then((m) => m.PageSectionStoreAssurances),
  ),
  pull_quote: lazySection(() => import('@app/components/page-section/pull-quote').then((m) => m.PageSectionPullQuote)),
  partner_strip: lazySection(() =>
    import('@app/components/page-section/partner-strip').then((m) => m.PageSectionPartnerStrip),
  ),
  // Elements a merchant composed, with no design of their own.
  free_section: lazySection(() =>
    import('@app/components/page-section/free-section').then((m) => m.PageSectionFreeSection),
  ),
  contact_panel: lazySection(() =>
    import('@app/components/page-section/contact-panel').then((m) => m.PageSectionContactPanel),
  ),

  // The pages' anchors (`PAGE_ANCHORS`): the working part of a page, drawn by
  // each design as its page always was. They hydrate with the page, never on
  // sight: a form that waits to be scrolled to does not work.
  contact_form: eagerSection(() => import('@app/components/storefront/contact').then((m) => m.StorefrontContact)),
  'contact_form@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/contact').then((m) => m.WebsideStorefrontContact),
  ),
  feedback_form: eagerSection(() => import('@app/components/storefront/feedback').then((m) => m.StorefrontFeedback)),
  'feedback_form@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/feedback').then((m) => m.WebsideStorefrontFeedback),
  ),
  withdrawal_form: eagerSection(() =>
    import('@app/components/storefront/withdrawal').then((m) => m.StorefrontWithdrawal),
  ),
  'withdrawal_form@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/withdrawal').then((m) => m.WebsideStorefrontWithdrawal),
  ),
  product_listing: eagerSection(() =>
    import('@app/components/storefront/product-listing').then((m) => m.StorefrontProductListing),
  ),
  'product_listing@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/product-listing').then(
      (m) => m.WebsideStorefrontProductListing,
    ),
  ),
  search_results: eagerSection(() => import('@app/components/storefront/search').then((m) => m.StorefrontSearch)),
  'search_results@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/search').then((m) => m.WebsideStorefrontSearch),
  ),
  // Drawn by the page that holds them, in every design (`providePageDrawing`).
  // An article is drawn among its page's own markup (`useSectionsAroundAnchor`), never through here.
  article: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  blog_listing: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  blog_category_list: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  blog_author: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  offers_listing: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  gift_card_purchase: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  loyalty_programme: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  content_text: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  // The cart is drawn by its page too, above the sections (`components/storefront/saved-cart.ts`).
  cart_main: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  // The account's pages are drawn by its frame (`components/storefront/account-page.ts`).
  account_overview: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  account_page: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  // The sign-in's and the sign-up's by theirs (`components/storefront/auth-page.ts`).
  auth_form: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  // The checkout's by its own (`components/chrome/checkout-frame.ts`), the order confirmation by
  // `components/storefront/confirmation-page.ts`.
  checkout_main: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  order_confirmation: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  message_result: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  not_found: eagerSection(() =>
    import('@app/components/storefront/saved-page').then((m) => m.PageDrawing),
  ),
  product_main: eagerSection(() =>
    import('@app/components/storefront/product/main').then((m) => m.StorefrontProductMain),
  ),
  'product_main@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/product-detail').then((m) => m.WebsideStorefrontProductDetail),
  ),

  // The rest of the product page, from the product the page loaded
  // (`useProductPage`), in the file of each design's anchor (it says why).
  // They hydrate with the page: the reviews read the session, and the
  // suggestions wait to be seen by themselves.
  product_reviews: eagerSection(() =>
    import('@app/components/storefront/product/main').then((m) => m.ProductReviewsBand),
  ),
  'product_reviews@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/product-detail').then((m) => m.ProductReviewsBand),
  ),
  product_suggestions: eagerSection(() =>
    import('@app/components/storefront/product/main').then((m) => m.ProductSuggestionsBand),
  ),
  'product_suggestions@webside': eagerSection(() =>
    import('@app/components/variants/webside/storefront/product-detail').then((m) => m.ProductSuggestionsBand),
  ),
  // The cart's go with its basket, not with a product, and that file is far too big to load for them.
  'product_suggestions:cart': eagerSection(() =>
    import('@app/components/cart/suggestions-band').then((m) => m.CartSuggestionsBand),
  ),
  'product_suggestions:cart@webside': eagerSection(() =>
    import('@app/components/variants/webside/cart/suggestions-band').then((m) => m.WebsideCartSuggestionsBand),
  ),
};

/**
 * The element registry: the components of ours that draw an element block
 * (`components/page-section/element.ts`), by its type, and `ui`, which draws every UI library
 * element (`shared/builder/nuxt-ui`). Every design draws every element, so
 * there are no variants: a design dresses them through its UI theme, and
 * a section through the look it gives (`ElementLooks`). Each is its own lazy
 * chunk.
 */
export const elementRegistry: Record<string, Type<unknown>> & { ui: Type<unknown> } = {
  ui: asyncComponent(() => import('@app/components/page-section/element/ui').then((m) => m.PageSectionElementUi)),
  button: asyncComponent(() =>
    import('@app/components/page-section/element/button').then((m) => m.PageSectionElementButton),
  ),
  form: asyncComponent(() => import('@app/components/page-section/element/form').then((m) => m.PageSectionElementForm)),
  image: asyncComponent(() =>
    import('@app/components/page-section/element/image').then((m) => m.PageSectionElementImage),
  ),
  text: asyncComponent(() => import('@app/components/page-section/element/text').then((m) => m.PageSectionElementText)),
  blog_posts: asyncComponent(() =>
    import('@app/components/page-section/element/blog-posts').then((m) => m.PageSectionElementBlogPosts),
  ),
  language_select: asyncComponent(() =>
    import('@app/components/page-section/element/language-select').then((m) => m.PageSectionElementLanguageSelect),
  ),
  page_trail: asyncComponent(() =>
    import('@app/components/page-section/element/page-trail').then((m) => m.PageSectionElementPageTrail),
  ),
  page_contents: asyncComponent(() =>
    import('@app/components/page-section/element/page-contents').then((m) => m.PageSectionElementPageContents),
  ),
  search: asyncComponent(() =>
    import('@app/components/page-section/element/search').then((m) => m.PageSectionElementSearch),
  ),
  store_menu: asyncComponent(() =>
    import('@app/components/page-section/element/store-menu').then((m) => m.PageSectionElementStoreMenu),
  ),
};

/**
 * Resolve a section component with the tenant-variant fallback chain:
 * ``<type>@<tenantSchema>`` → ``<type>`` → undefined (skipped by the
 * Renderer), first in the page's own drawing of it, ``<type>:<pageType>``, with the same chain. The section's ``component_type`` stays generic in the
 * layout data — which RENDERING a tenant gets is a presentation
 * concern resolved here at runtime.
 */
export function resolveSectionComponent(
  componentType: string,
  tenantSchema?: string | null,
  pageType?: AnchoredPageType,
) {
  const drawing = (key: string) =>
    (tenantSchema && componentRegistry[`${key}@${tenantSchema}`]) || componentRegistry[key];
  return (pageType && drawing(`${componentType}:${pageType}`)) || drawing(componentType);
}
