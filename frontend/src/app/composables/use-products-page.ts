import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useI18n } from '@core/i18n';
import { useRequestHeaders } from '@core/request';
import { useSiteConfig } from '@core/runtime-config';
import { defineItemList, defineWebPage, useSchemaOrg } from '@core/schema-org';
import type { ProductCategoryDetail, ProductMeiliSearchResponse } from '@shared/openapi/types.gen';
import { htmlToPlainText } from '@shared/utils/html';
import { translatedLocales } from '@shared/utils/translations';
import { missingPageError } from '@app/utils/page-error';
import { extractTranslated } from '@app/utils/translate';
import { useApi } from './use-api';
import { useDocumentLocales } from './use-document-locales';
import { useFaqSchema } from './use-faq-schema';
import { useHtmlContent } from './use-html-content';
import { useOgImage } from './use-og-image';
import { useProductListingSearch } from './use-product-listing-search';
import { useSetupScope } from './use-setup-scope';
import { useTenantBranding } from './use-tenant-branding';

/**
 * What the products pages need that is not their drawing: the head, the
 * schema.org collection and its page-1 ItemList, and for a category page
 * the category itself with its 404/503.
 *
 * Shared by every drawing of the pages
 * (`components/storefront/products-index.ts`,
 * `components/storefront/products-category.ts` and the tenants' own), so the
 * requests, their keys and the SEO are decided once. Call them from a body's
 * `asyncSetup`, before the first `await`.
 */

/**
 * The products behind a collection's Schema.org ItemList: the page of the
 * listing the visitor is on, from the listing's own search (the page
 * composables start it, the listing and the filter column join it), so the
 * collection is machine-readable without a request of its own. Positions
 * continue from the page's `offset`.
 */
function itemListNode(
  baseUrl: string,
  name: () => string,
  products: Signal<ProductMeiliSearchResponse | null | undefined>,
  offset: Signal<number>,
) {
  useSchemaOrg([
    defineWebPage({ '@type': 'CollectionPage' }),
    // `itemListElement` is object-typed, so it cannot be a getter since
    // the @unhead/schema-org v3 definer-type rewrite — the whole node is
    // one computed instead.
    defineItemList(
      computed(() => ({
        name: name(),
        itemListElement: (products()?.results ?? []).map((p, i) => ({
          '@type': 'ListItem' as const,
          position: offset() + i + 1,
          url: `${baseUrl}/products/${p.master ?? p.id}/${p.slug}`,
          name: p.name,
        })),
      })),
    ),
  ]);
}

/**
 * The store-wide products page's head and structured data, worded by the
 * drawing's own `t`.
 */
export async function useProductsIndexPage(t: ReturnType<typeof useI18n>['t']) {
  const { ogImageUrl } = useTenantBranding();
  const baseUrl = useSiteConfig().url;

  const inPageScope = useSetupScope();
  const { request, offset } = useProductListingSearch(undefined);
  const { data: seoProducts } = await request;

  inPageScope(() => {
    useSeoMeta({
      // `seo.title`, not `title`: the latter is also the page's h1.
      title: () => t('seo.title'),
      description: () => t('seo.description'),
      ogTitle: () => t('seo.title'),
      ogDescription: () => t('seo.description'),
      ogType: 'website',
      // The tenant's own logo, so a social preview carries its brand.
      ogImage: ogImageUrl(),
      ogImageAlt: () => t('title'),
    });

    itemListNode(baseUrl, () => t('title'), seoProducts, offset);
  });
}

/**
 * A category page's category, its head and its structured data, worded
 * by the drawing's own `t`.
 */
export async function useProductCategoryPage(categoryId: string, t: ReturnType<typeof useI18n>['t']) {
  const { locale } = useI18n();
  const ogImageOf = useOgImage();
  const { ogImageUrl } = useTenantBranding();
  const baseUrl = useSiteConfig().url;
  // Before the first await, like every composable here (see useBlogPostPage).
  const { declare, canonicalUrl } = useDocumentLocales();
  const { sanitizeVisibleArticle } = useHtmlContent();
  const inPageScope = useSetupScope();

  // Started before the category is awaited: it needs only the id, and a
  // request started after an await has no injection context, so it would
  // outlive the page (see useBlogCategoryPage).
  const { request: listingRequest, offset } = useProductListingSearch(Number(categoryId));

  const { data: category, error: categoryError } = await useApi<ProductCategoryDetail>(
    `/api/products/categories/${categoryId}`,
    {
      key: `category${categoryId}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        languageCode: locale,
      },
    },
  );

  if (!category()) {
    // Normalize upstream 5xx to 503 (see pages/products/id/slug.ts):
    // temporary for crawlers + retryable by error.ts's one-shot reload.
    throw missingPageError(t, categoryError());
  }

  const { data: seoProducts } = await listingRequest;

  const categoryName = computed(() => extractTranslated(category(), 'name', locale()) ?? '');

  // `undefined`, never '': an empty value still emits
  // `<meta name="description" content>`, which is strictly worse than no
  // tag at all (see use-blog-category-page.ts).
  //
  // Plain text: the description is the editor's rich text, and it feeds
  // both the meta tag and the excerpt under the title — which printed
  // "<p>Όλα όσα χρειάζεται…</p>" with its tags as text.
  const categoryDescription = computed(
    () =>
      htmlToPlainText(
        extractTranslated(category(), 'seoDescription', locale()) ||
          extractTranslated(category(), 'description', locale()) ||
          '',
      ) || undefined,
  );

  // ProductCategoryDetail has no image field — use the first product image
  // from the SEO prefetch if available, with the size it is served at,
  // otherwise fall back to the tenant's logo (matches setups.ts:17) so OG
  // previews carry the tenant brand, not the platform logo. The logo's size
  // is not known, so it states none.
  const ogImage = computed(() => {
    const first = seoProducts()?.results?.[0];
    return (
      ogImageOf(first?.mainImagePath, {
        width: first?.mainImageWidth,
        height: first?.mainImageHeight,
      }) ?? { url: ogImageUrl() }
    );
  });

  // The canonical and the hreflang set are built from the entity's OWN
  // id+slug, never from route.path: the [slug] segment is decorative (the
  // id resolves the record), so /{id}/anything renders the same page and —
  // self-canonicalising — every variant became its own indexable URL.
  // Declaring the document (useDocumentLocales) hands that to
  // setupPageHeader, which names the locale each version really exists in;
  // a page writing its own canonical or hreflang is what pointed every
  // /en/** page at the Greek URL.
  declare(
    translatedLocales(category()?.translations, 'name'),
    `/products/category/${category()?.id}/${category()?.slug}`,
  );

  // Prefer the merchant's own SEO title; otherwise qualify the bare
  // category name, which on its own ("Powerbank") is too thin to describe
  // the page in a result listing.
  const categoryDocumentTitle = computed(() => {
    const seoTitle = extractTranslated(category(), 'seoTitle', locale());
    if (seoTitle) return seoTitle;
    return categoryName() ? t('page.title', { name: categoryName() }) : t('title');
  });

  inPageScope(() => {
    useSeoMeta({
      title: () => categoryDocumentTitle(),
      ogUrl: () => canonicalUrl(),
      description: () => categoryDescription(),
      ogTitle: () => categoryName() || t('title'),
      ogDescription: () => categoryDescription(),
      ogType: 'website',
      ogImage: () => ogImage().url,
      ogImageWidth: () => ogImage().width,
      ogImageHeight: () => ogImage().height,
      ogImageAlt: () => categoryName() || t('title'),
    });

    itemListNode(baseUrl, () => categoryName() || t('title'), seoProducts, offset);
  });

  // The store's own text above and below the products, as the rich text
  // it wrote; `categoryDescription` is the plain text of the head.
  const categoryIntro = computed(() =>
    sanitizeVisibleArticle(extractTranslated(category(), 'description', locale()), category()?.embeddedVideos ?? []),
  );
  const categoryFooter = computed(() =>
    sanitizeVisibleArticle(extractTranslated(category(), 'footerText', locale()), category()?.embeddedVideos ?? []),
  );
  // From the stored texts: the drawn ones add a line under a video.
  inPageScope(() =>
    useFaqSchema(
      `${extractTranslated(category(), 'description', locale()) ?? ''}${extractTranslated(category(), 'footerText', locale()) ?? ''}`,
    ),
  );

  return { category, categoryName, categoryDescription, categoryIntro, categoryFooter };
}
