import { Component, computed, input } from '@angular/core';
import type { Type } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useSiteConfig } from '@core/runtime-config';
import { defineBreadcrumb, defineProduct, defineWebPage, useSchemaOrg } from '@core/schema-org';
import { UiDynamic } from '@ui/core/dynamic';
import { htmlToPlainText } from '@shared/utils/html';
import { translatedLocales } from '@shared/utils/translations';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useDateLocale } from '@app/composables/use-date-locale';
import { useDocumentLocales } from '@app/composables/use-document-locales';
import { useFaqSchema } from '@app/composables/use-faq-schema';
import { useProductAssurances } from '@app/composables/use-product-assurances';
import { useProductCategoryPath } from '@app/composables/use-product-category-path';
import { useProductDetail } from '@app/composables/use-product-detail';
import { provideProductPage } from '@app/composables/use-product-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { useTenantStore } from '@app/stores/tenant';
import { productSchemaOrg } from '@app/utils/product-schema-org';
import { pathLocation } from '@app/utils/route';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './product-detail.i18n';
import { StorefrontSavedPage } from './saved-page';

/**
 * The page of a product, one for every design: it loads the product, answers
 * the 404, the 503 and the redirect, and writes the head and the structured
 * data, once. What a shopper sees are sections (`template:product`), which take
 * the product from it (`useProductPage`): the page's anchor, always there and
 * once, the reviews, the suggestions and whatever the store adds between them.
 * A store that never saved the page, or whose page cannot be read, has the
 * design's own.
 */
@Component({
  selector: 'app-storefront-product-detail',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './product-detail.html',
})
export class StorefrontProductDetail {
  /** The product drawn: the one the route names, or the one a builder preview draws the page on. */
  readonly productId = input.required<string>();

  /** The page as the store's design has it for a store that never saved it (its `StandardPage`). */
  readonly standardPage = input.required<Type<unknown>>();

  /** The design's breadcrumb of a record. */
  readonly recordTrail = input.required<Type<unknown>>();

  /** The design's room around a saved page, where its frame has none of its own. */
  readonly frameAttrs = input<{ class: string }>();

  protected readonly StorefrontSavedPage = StorefrontSavedPage;

  protected readonly state = asyncSetup(async (scope) => {
    const { t, locale } = useStoreI18n('components/Storefront/ProductDetail', MESSAGES);
    const tenantStore = useTenantStore();
    const { dateLocale } = useDateLocale();
    const localePath = useLocalePath();
    const siteConfig = useSiteConfig();
    const { productUrl } = useUrls();
    const { declare, canonicalUrl } = useDocumentLocales();
    // Where the product sits in the catalogue (Home › Charging › Power banks
    // › the product): the breadcrumb and the structured data's category.
    // Started beside the product's own requests.
    const {
      categoryPath,
      parentCrumbs,
      ready: categoriesReady,
    } = useProductCategoryPath(
      () => product()?.category,
      () => t('breadcrumb.items.products.label'),
    );
    // The store's sections are read beside the product, never with its id: one
    // answer serves every product.
    const [detail, { page, sections: saved }] = await Promise.all([
      useProductDetail(this.productId(), t),
      useBuilderSections('product'),
    ]);
    const {
      product,
      productReviews,
      productReviewsEnabled,
      productName,
      productTitle,
      productDescription,
      ogImage,
      catalogueImageUrls,
      variantGroupSchema,
    } = detail;
    await categoriesReady;
    const assurances = await scope(() => useProductAssurances(this.productId()));
    const reviewsShown = computed(
      () =>
        productReviewsEnabled() &&
        (!page() || saved().some(({ componentType }) => componentType === 'product_reviews')),
    );
    scope(() => provideProductPage({ ...detail, assurances, reviewsShown }));
    // The canonical and the hreflang set are built from the product's OWN
    // id+slug (useDocumentLocales -> setupPageHeader), in the tenant's own
    // origin, and name only the locales the product is written in.
    declare(translatedLocales(product()?.translations, 'name'), productUrl(product()!.id, product()!.slug));
    const breadcrumb = computed(() => [...parentCrumbs(), { label: productName() }]);
    scope(() =>
      useSeoMeta({
        title: () => productTitle(),
        description: () => productDescription(),

        ogTitle: () => productTitle(),
        ogDescription: () => productDescription(),
        ogImage: () => ogImage()?.url,
        ogImageWidth: () => ogImage()?.width,
        ogImageHeight: () => ogImage()?.height,
        ogImageAlt: () => productTitle(),
        ogUrl: () => canonicalUrl(),
        ogSiteName: siteConfig.name,
        ogLocale: () => dateLocale(),

        twitterCard: 'summary_large_image',
        twitterImageAlt: () => productTitle(),
      }),
    );
    // 'product' is a valid OG type per the OpenGraph spec for product detail pages;
    // rich structured data is conveyed via Schema.org in useSchemaOrg below.
    // Set via useHead because useSeoMeta's own list of types omits 'product'.
    scope(() => useHead({ meta: [{ property: 'og:type', content: 'product' }] }));
    // The LCP photograph is preloaded by the gallery itself, at the exact
    // URL and srcset its <img> asks for; preloading the 1200x630 social
    // card here fetched an image no element on the page shows.
    scope(() =>
      useHead({
        meta: [
          {
            name: 'keywords',
            content: extractTranslated(product(), 'seoKeywords', locale()) || productTitle(),
          },
        ],
      }),
    );
    scope(() =>
      useSchemaOrg([
        // The product's first photograph, not the store's logo, which the
        // schema module puts there when the page names nothing.
        defineWebPage(computed(() => ({ primaryImageOfPage: catalogueImageUrls()[0] }))),
        // Object-valued schema properties (image, offers, aggregateRating,
        // review) may not be per-property getters: a reactive node is
        // a single computed() over plain values.
        defineProduct(
          computed(() =>
            productSchemaOrg({
              product: product()!,
              name: productName(),
              description: htmlToPlainText(extractTranslated(product(), 'description', locale()) || ''),
              url: canonicalUrl(),
              imageUrls: catalogueImageUrls(),
              storeName: tenantStore.siteName(),
              currency: tenantStore.defaultCurrency(),
              // The category's trail by name, the form Google reads.
              category: categoryPath()
                .map((node) => node.label)
                .join(' > '),
              variantGroup: variantGroupSchema(),
              // Only what the page shows (Google's review snippet rules): none without their section.
              reviews: reviewsShown() ? (productReviews()?.results ?? []) : null,
              anonymousReviewer: t('reviews.anonymous'),
              reviewComment: (review) => extractTranslated(review, 'comment', locale()),
            }),
          ),
        ),

        // Where the page stands, for search engines: said whether the store shows the trail or not.
        defineBreadcrumb(
          computed(() => ({
            itemListElement: [
              {
                name: t('breadcrumb.items.index.label'),
                item: localePath('index'),
              },
              ...parentCrumbs().map((crumb) => ({
                name: crumb.label,
                item: localePath(pathLocation(crumb.to)),
              })),
              {
                name: productName(),
                item: canonicalUrl(),
              },
            ],
          })),
        ),
      ]),
    );
    scope(() => useFaqSchema(extractTranslated(product(), 'description', locale())));
    return { page, saved, breadcrumb };
  });
}
