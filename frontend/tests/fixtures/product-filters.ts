import type {
  Attribute,
  AttributeValue,
  BlogPostMeiliSearchResponse,
  BlogPostMeiliSearchResult,
  Brand,
  ProductCategory,
  ProductCategoryDetail,
  ProductMeiliSearchResponse,
  ProductMeiliSearchResult,
} from '@shared/openapi/types.gen';
import type { ProductFilters } from '@shared/types/product-filters';
import { FIXTURE_TIMESTAMP, fixtureUuid } from './product';

/**
 * The URL-derived filter state `useProductFilters().filters` holds with
 * no query string at all — every field present, as the composable
 * builds it (`app/composables/use-product-filters.ts`).
 */
export function makeProductFilters(overrides: Partial<ProductFilters> = {}): ProductFilters {
  return {
    search: '',
    priceMin: undefined,
    priceMax: undefined,
    likesMin: undefined,
    viewsMin: undefined,
    categories: [],
    sort: '',
    attributeValues: [],
    brands: [],
    inStock: false,
    onOffer: false,
    ...overrides,
  };
}

/**
 * A `ProductCategory` as `/api/products/categories/all` lists it, valid
 * against the generated `zProductCategory`. Its name lives in parler
 * `translations` — a fixture with a top-level `name` renders nothing,
 * because every reader goes through `extractTranslated`.
 *
 * Defaults: id 1, named `Κατηγορία 1` / `Category 1`, a root node.
 * `name` sets both locales' names in one go.
 */
export function makeCategory(
  overrides: Partial<ProductCategory> & { name?: { el: string; en: string } } = {},
): ProductCategory {
  const { name, ...rest } = overrides;
  const id = rest.id ?? 1;
  return {
    id,
    embeddedVideos: [],
    translations: {
      el: { name: name?.el ?? `Κατηγορία ${id}`, description: '', seoTitle: '', seoDescription: '', seoKeywords: '' },
      en: { name: name?.en ?? `Category ${id}`, description: '', seoTitle: '', seoDescription: '', seoKeywords: '' },
    },
    slug: `category-${id}`,
    active: true,
    parent: null,
    level: 0,
    treeId: id,
    mainImagePath: '',
    mainImageAlt: '',
    recursiveProductCount: 0,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(5, id),
    ...rest,
  };
}

/** The category `category` as `/api/products/categories/<id>` answers it, with its texts in both locales, valid against `zProductCategoryDetail`. */
export function makeCategoryDetail(
  category: ProductCategory,
  texts: { description?: string; footerText?: string } = {},
): ProductCategoryDetail {
  const { el, en } = category.translations;
  return { ...category, translations: { el: { ...el, ...texts }, en: { ...en, ...texts } }, children: [] };
}

/** A `Brand` as `/api/products/brands/all` lists it, valid against `zBrand`. */
export function makeBrand(overrides: Partial<Brand> = {}): Brand {
  const id = overrides.id ?? 1;
  return { id, name: `Μάρκα ${id}`, ...overrides };
}

/** An `Attribute` (e.g. Colour), valid against `zAttribute`. `name` sets both locales. */
export function makeAttribute(overrides: Partial<Attribute> & { name?: { el: string; en: string } } = {}): Attribute {
  const { name, ...rest } = overrides;
  const id = rest.id ?? 1;
  return {
    id,
    uuid: fixtureUuid(6, id),
    translations: {
      el: { name: name?.el ?? `Χαρακτηριστικό ${id}` },
      en: { name: name?.en ?? `Attribute ${id}` },
    },
    active: true,
    sortOrder: id,
    valuesCount: 0,
    usageCount: 0,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    ...rest,
  };
}

/**
 * An `AttributeValue` (e.g. Red) of attribute `attribute`, valid against
 * `zAttributeValue`. `value` sets both locales.
 */
export function makeAttributeValue(
  overrides: Partial<AttributeValue> & { value?: { el: string; en: string } } = {},
): AttributeValue {
  const { value, ...rest } = overrides;
  const id = rest.id ?? 1;
  return {
    id,
    uuid: fixtureUuid(7, id),
    attribute: 1,
    attributeName: 'Attribute 1',
    translations: {
      el: { value: value?.el ?? `Τιμή ${id}` },
      en: { value: value?.en ?? `Value ${id}` },
    },
    active: true,
    sortOrder: id,
    usageCount: 0,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    ...rest,
  };
}

/** One product hit of `/api/products/search`, valid against `zProductMeiliSearchResult`. */
export function makeProductSearchHit(overrides: Partial<ProductMeiliSearchResult> = {}): ProductMeiliSearchResult {
  const id = overrides.id ?? 1;
  return {
    id,
    languageCode: 'el',
    name: `Προϊόν ${id}`,
    description: '',
    master: id,
    slug: `product-${id}`,
    mainImagePath: '',
    mainImageWidth: null,
    mainImageHeight: null,
    matchesPosition: null,
    rankingScore: null,
    formatted: null,
    contentType: 'product',
    finalPrice: 62,
    effectivePrice: overrides.finalPrice ?? 62,
    priorPrice: null,
    announcedDiscountPercent: null,
    price: 50,
    offerKind: null,
    stock: 10,
    likesCount: 0,
    viewCount: 0,
    reviewAverage: null,
    vatPercent: 24,
    categoryName: null,
    brandName: null,
    reviewCount: 0,
    createdAt: null,
    lowStockThreshold: null,
    ...overrides,
  };
}

/**
 * The `/api/products/search` payload, valid against
 * `zProductMeiliSearchResponse`. `estimatedTotalHits` follows `results`
 * unless given; `queryId` is fixed so a click can be traced to it.
 */
export function makeProductSearchResponse(
  overrides: Partial<ProductMeiliSearchResponse> = {},
): ProductMeiliSearchResponse {
  const results = overrides.results ?? [];
  return {
    queryId: fixtureUuid(8, 1),
    relaxedQuery: null,
    limit: 12,
    offset: 0,
    estimatedTotalHits: results.length,
    results,
    ...overrides,
  };
}

/** One blog-post hit of `/api/search`, valid against `zBlogPostMeiliSearchResult`. */
export function makeBlogPostSearchHit(overrides: Partial<BlogPostMeiliSearchResult> = {}): BlogPostMeiliSearchResult {
  const id = overrides.id ?? 1;
  return {
    id,
    languageCode: 'el',
    title: `Άρθρο ${id}`,
    subtitle: '',
    body: '',
    master: id,
    slug: `post-${id}`,
    mainImagePath: '',
    matchesPosition: null,
    rankingScore: null,
    formatted: null,
    contentType: 'blog_post',
    ...overrides,
  };
}

/** The blog half of `/api/search`, valid against `zBlogPostMeiliSearchResponse`. */
export function makeBlogPostSearchResponse(
  overrides: Partial<BlogPostMeiliSearchResponse> = {},
): BlogPostMeiliSearchResponse {
  const results = overrides.results ?? [];
  return {
    queryId: fixtureUuid(8, 2),
    relaxedQuery: null,
    limit: 3,
    offset: 0,
    estimatedTotalHits: results.length,
    results,
    ...overrides,
  };
}
