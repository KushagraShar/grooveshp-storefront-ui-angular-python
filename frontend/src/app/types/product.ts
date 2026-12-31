import type { Product, ProductCard, ProductMeiliSearchResult } from '@shared/openapi/types.gen';

/** What a product card can show: a product, its short form in a list, or a hit of the search, which names its product in `master`. */
export type CardProduct = Product | ProductCard | ProductMeiliSearchResult;
