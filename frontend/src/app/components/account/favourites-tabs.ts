import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { cx } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { useFavouriteCounts } from '@app/composables/use-favourite-counts';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './favourites-tabs.i18n';

/**
 * The favourites pages' tabs — saved products and saved posts, each with
 * its count. They are two pages, so the tabs are links (the one on
 * screen marked `aria-current`), not an in-page tab list.
 *
 * The counts are this component's own requests rather than the pages':
 * each page lists one of the two and still needs the other's total.
 */
@Component({
  selector: 'app-account-favourites-tabs',
  imports: [UiBadge, UiLink],
  host: { 'data-host': '' },
  templateUrl: './favourites-tabs.html',
})
export class AccountFavouritesTabs {
  readonly current = input.required<'products' | 'posts'>();

  protected readonly String = String;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Account/FavouritesTabs', MESSAGES);
    const localePath = useLocalePath();
    const blogEnabled = useStoreFeature('blog');
    const { products, posts } = await useFavouriteCounts();
    // Saved posts exist only with the blog: without it, no posts tab.
    const tabs = computed(() => [
      {
        key: 'products' as const,
        label: t('products'),
        count: products(),
        to: localePath('account-favourites-products'),
      },
      ...(blogEnabled()
        ? [{ key: 'posts' as const, label: t('posts'), count: posts(), to: localePath('account-favourites-posts') }]
        : []),
    ]);
    return { t, tabs };
  });
}
