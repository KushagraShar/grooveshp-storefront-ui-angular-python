import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { LinkTo } from '@ui/link/link-to';
import { useProductCategoriesNav } from '@app/composables/use-product-categories-nav';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './nav.i18n';

/**
 * Crawlable category navigation for the products listing.
 *
 * `/products/category/{id}/{slug}` is emitted into every tenant's
 * sitemap, and the `product_categories` page-builder section that links
 * there is one a tenant has to opt into on its homepage. Without these
 * links its category pages would be orphans — indexable URLs with zero
 * internal links, which Google treats as low-value and crawls rarely.
 *
 * Deliberately plain anchors in a `<nav>`, rendered server-side and not
 * behind a carousel or a filter control: this exists to be followed.
 */
@Component({
  selector: 'app-webside-product-categories-nav',
  imports: [LinkTo],
  host: { 'data-host': '' },
  templateUrl: './nav.html',
})
export class WebsideProductCategoriesNav {
  protected readonly extractTranslated = extractTranslated;

  protected readonly state = asyncSetup(async () => {
    const { locale, t } = useStoreI18n('components/variants/webside/Product/Categories/Nav', MESSAGES);
    const localePath = useLocalePath();
    const { data: categories } = await useProductCategoriesNav();
    const items = computed(() => categories()?.results ?? []);
    return { locale, t, localePath, items };
  });
}
