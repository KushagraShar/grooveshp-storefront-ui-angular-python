import { computed } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { useRequestHeaders } from '@core/request';
import type { ListProductReviewsResponse, ProductRetrieve } from '@shared/openapi/types.gen';
import { htmlToPlainText } from '@shared/utils/html';
import { buildMediaStreamImageUrl, SEARCH_IMAGE_VARIANT } from '@shared/utils/media-stream';
import { productCurrentPrice } from '@shared/utils/product-price';
import { useTenantStore } from '@app/stores/tenant';
import { useUserStore } from '@app/stores/user';
import { ga4ItemFromProduct } from '@app/utils/checkout-analytics';
import { missingPageError } from '@app/utils/page-error';
import type { ProductGroupSchema } from '@app/utils/product-schema-org';
import { DEFAULT_REVIEW_SORT, REVIEW_SORTS } from '@app/utils/review-sort';
import { capitalize } from '@app/utils/str';
import { extractTranslated, resolveTranslated } from '@app/utils/translate';
import { useApi } from './use-api';
import { useGA4 } from './use-ga4';
import { useHtmlContent } from './use-html-content';
import { useMediaStreamBaseUrl } from './use-media-stream-image';
import { useMetaPixel } from './use-meta-pixel';
import { useOgImage } from './use-og-image';
import { useOpenAIPixel } from './use-open-ai-pixel';
import { useProductImages } from './use-product-images';
import { useProductVariants } from './use-product-variants';
import { useProductPromotions } from './use-public-promotions';
import { useRecentlyViewed } from './use-recently-viewed';
import { useShopperPrice } from './use-shopper-price';
import { useStoreFeature } from './use-store-feature';
import { useTikTokPixel } from './use-tik-tok-pixel';
import { useUrls } from './use-urls';
import { useViewCount } from './use-view-count';

/**
 * Everything a product page needs that is not its drawing: the product,
 * its images and reviews, the 404/503 a missing or failing product
 * becomes, the name, title, description and specifications, the price
 * this shopper pays, the favourite, and the page's client effects (view
 * count, recently viewed, the shopper's favourites, the analytics
 * pixels' view event).
 *
 * Shared by every drawing of the page
 * (`components/storefront/product-detail.ts` and
 * the tenants' own), so a fix to what the page does lands once. The
 * head, the breadcrumb and the structured data stay with each drawing: they
 * describe what that drawing shows. Call it from a body's `asyncSetup`, before
 * the first `await`, with its own `t`: the specification labels are in the
 * drawing's messages.
 */
export async function useProductDetail(productId: string, t: ReturnType<typeof useI18n>['t']) {
  const { locale } = useI18n();
  // Every store and composable is read before the first await: after one there
  // is no injection context (see useBlogPostPage), and a hook has no component
  // to belong to.
  const tenantStore = useTenantStore();
  const productReviewsEnabled = useStoreFeature('productReviews');
  const { getFavouriteIdByProductId } = useUserStore();
  const { transformImages } = useHtmlContent();
  const ogImageOf = useOgImage();
  const localePath = useLocalePath();
  const { productUrl } = useUrls();
  const mediaStreamBaseUrl = useMediaStreamBaseUrl();
  const recentlyViewed = useRecentlyViewed();
  const metaPixel = useMetaPixel();
  const tiktokPixel = useTikTokPixel();
  const openaiPixel = useOpenAIPixel();
  const ga4 = useGA4();

  // Track product view count (client-side only, fire-and-forget)
  const { trackView } = useViewCount();
  trackView('product', Number(productId));

  // The product, its images and its reviews are requested together: all
  // three are needed for SSR (the gallery, the review section, Schema.org)
  // and need only the id.
  const productRequest = useApi<ProductRetrieve>(`/api/products/${productId}`, {
    key: `product${productId}`,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      languageCode: locale,
    },
  });
  const imagesRequest = useProductImages(Number(productId));
  const reviewsRequest = useApi<ListProductReviewsResponse>(`/api/products/${productId}/reviews`, {
    key: `productReviewsSchema${productId}`,
    // With reviews off none are fetched, so none reach the page or its
    // structured data (Django answers 404 for them too).
    enabled: productReviewsEnabled,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      languageCode: locale,
      ordering: REVIEW_SORTS[DEFAULT_REVIEW_SORT],
    },
  });
  const { data: product, error: productError, refresh: refreshProduct } = productRequest;

  // What the drawings' variant selector and offer panel read, started here
  // so they do not wait for the product, its images and its reviews, then
  // the categories, before their own requests begin (they need only the
  // id). Under the keys and options their composables use, so the panels
  // find the answers already in the render. The variants are asked once the
  // product says it belongs to a group (`execute` below): most products do
  // not, and the call would be wasted on them; the offers do not depend on
  // the product, so they start now.
  const variantsRequest = useProductVariants(Number(productId), () => product()?.variantGroup);
  const offersRequest = useProductPromotions(Number(productId));
  const { data: productImages } = imagesRequest;
  const { data: productReviews, refresh: refreshProductReviews } = reviewsRequest;

  /**
   * The product's name in the best language it EXISTS in.
   *
   * Per field rather than per row (`extractTranslated` picks the row's
   * language): the page's `<h1>` stays filled even where the page's
   * language has a translation whose name was left empty.
   */
  const productName = computed(
    () =>
      resolveTranslated(product(), 'name', locale(), [tenantStore.defaultLocale()])?.value ||
      extractTranslated(product(), 'seoTitle', locale()) ||
      '',
  );

  const productTitle = computed(() => capitalize(extractTranslated(product(), 'seoTitle', locale()) || productName()));

  const productDescription = computed(() => {
    const seoDesc = extractTranslated(product(), 'seoDescription', locale());
    if (seoDesc) return seoDesc;

    const rawDescription = extractTranslated(product(), 'description', locale()) || '';
    return htmlToPlainText(rawDescription).slice(0, 160);
  });

  const sanitizedDescription = computed(() =>
    transformImages(extractTranslated(product(), 'description', locale()) ?? ''),
  );

  const productStock = computed(() => product()?.stock || 0);

  const productSpecifications = computed(() => {
    const specs = [];

    if (product()?.weight) {
      specs.push({
        label: t('weight'),
        value: `${product()!.weight!.value} ${product()!.weight!.unit || 'kg'}`,
      });
    }

    for (const attr of product()?.attributes ?? []) {
      specs.push({
        label: attr.attributeName,
        value: attr.value,
      });
    }

    return specs;
  });

  // What this shopper pays and what to strike through: retail renders
  // first, the wholesale price swaps in after hydration (see useShopperPrice).
  const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(() => product()?.id, product);

  const favouriteId = computed(() => (product() ? getFavouriteIdByProductId(product()!.id) : undefined));

  // The gallery as the catalogue feeds' variant (SEARCH_IMAGE_VARIANT):
  // one URL per image across the structured data, the sitemap and the
  // Google / Meta feeds. The first is the page's primary image.
  const catalogueImageUrls = computed(() =>
    (productImages() ?? [])
      .map((image) => image.mainImagePath)
      .filter((path): path is string => Boolean(path))
      .map((path) => buildMediaStreamImageUrl(mediaStreamBaseUrl(), path, SEARCH_IMAGE_VARIANT)),
  );

  const ogImage = computed(() =>
    ogImageOf(product()?.mainImagePath, {
      width: product()?.mainImageWidth,
      height: product()?.mainImageHeight,
    }),
  );

  // Meta/TikTok/OpenAI pixels and GA4 report the view once per page
  // mount, on the client only, so the prerender pass never produces a
  // phantom event. Meta's has a server leg too (`useMetaPixel`).
  let viewReported = false;
  function reportView() {
    if (viewReported || !product()) return;
    try {
      const productData = product()!;
      const pid = productData.id != null ? String(productData.id) : '';
      const price = Number(productCurrentPrice(productData) ?? productData.price ?? 0);
      // The same name the page shows, so what the pixels report and
      // what the shopper saw are one string.
      const reportedName = productName();
      metaPixel.trackViewContent(
        {
          currency: tenantStore.defaultCurrency(),
          value: price,
          contentType: 'product',
          contentIds: pid ? [pid] : [],
          contents: pid ? [{ id: pid, quantity: 1, itemPrice: price }] : [],
          contentName: reportedName,
        },
        productData.id,
      );
      openaiPixel.trackContentsViewed({
        currency: tenantStore.defaultCurrency(),
        amount: price,
        contents: pid ? [{ id: pid, name: reportedName, contentType: 'product', quantity: 1 }] : [],
      });
      tiktokPixel.trackViewContent({
        currency: tenantStore.defaultCurrency(),
        value: price,
        contentType: 'product',
        contentName: reportedName,
        contents: pid ? [{ contentId: pid, contentName: reportedName, quantity: 1, price }] : [],
      });
      ga4.trackViewItem({
        currency: tenantStore.defaultCurrency(),
        value: price,
        items: pid ? [ga4ItemFromProduct(productData, locale(), { name: reportedName, price, quantity: 1 })] : [],
      });
      viewReported = true;
    } catch (pixelErr) {
      log.warn('product:metaPixelViewContent', String((pixelErr as Error)?.message ?? pixelErr));
    }
  }

  onMounted(() => {
    reportView();

    // The recently-viewed history lives in localStorage, so it is written
    // on the client, once the translated data to show is at hand.
    if (!product()?.id) return;
    recentlyViewed.add({
      id: product()!.id,
      slug: product()!.slug ?? null,
      name: productName(),
      mainImagePath: product()!.mainImagePath ?? null,
      finalPrice: typeof product()!.finalPrice === 'number' ? productCurrentPrice(product()!) : null,
      pricePerUnit: product()!.pricePerUnit,
      addedAt: Date.now(),
    });
  });

  await productRequest;

  if (!product()) {
    // Distinguish "row really absent" (404) from "backend unavailable"
    // (5xx / timeout): a transient upstream failure must surface as 503 so
    // crawlers treat it as temporary (a 404 here de-indexes live products
    // during backend blips) and so error.ts's one-shot reload can self-heal the
    // visit.
    throw missingPageError(t, productError());
  }

  await Promise.all([
    imagesRequest,
    reviewsRequest,
    offersRequest,
    variantsRequest.then((variants) => variants.execute()),
  ]);

  // The product's variant group for the structured data: the other
  // variants' pages, and what they differ by where the store said which
  // standard property an axis is (`Attribute.schema_property`).
  const { axes, variants } = await variantsRequest;
  const variantGroupSchema = computed<ProductGroupSchema | undefined>(() => {
    const group = product()?.variantGroup;
    const siblings = variants().filter((variant) => variant.id !== product()?.id);
    if (!group || siblings.length === 0) return undefined;
    return {
      id: group,
      name: product()?.variantGroupTitle || productName(),
      variesBy: axes()
        .map((axis) => axis.schemaProperty)
        .filter(Boolean),
      variantPaths: siblings.map((variant) => localePath({ path: productUrl(variant.id, variant.slug) })),
    };
  });

  // The reviews' own sheet reports a change; the list on THIS page and the
  // product's average are what must move.
  const onReviewChanged = () => Promise.all([refreshProduct(), refreshProductReviews()]);

  return {
    product,
    productImages,
    productReviews,
    productReviewsEnabled,
    onReviewChanged,
    productName,
    productTitle,
    productDescription,
    sanitizedDescription,
    productStock,
    productSpecifications,
    displayFinalPrice,
    wasPrice,
    announcement,
    perUnit,
    favouriteId,
    ogImage,
    catalogueImageUrls,
    variantGroupSchema,
  };
}
