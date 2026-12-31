import { Component, computed, input, output } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiIcon } from '@ui/icon/icon';
import type { SearchResult } from '@shared/types/search';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { getDisplaySubtitle, getDisplayTitle } from '@app/utils/search';
import { MESSAGES } from './result.i18n';

@Component({
  selector: 'app-webside-search-result',
  imports: [ImgWithFallback, UiBadge, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './result.html',
})
export class WebsideSearchResult {
  readonly result = input.required<SearchResult>();

  readonly clicked = output<void>();

  readonly rootAttrs = input<RootAttrs>();

  private readonly i18n = useStoreI18n('components/variants/webside/Search/Result', MESSAGES);
  private readonly urls = useUrls();

  protected readonly contentTypeInfo = computed(() => {
    if (this.result().contentType === 'product') {
      return {
        icon: 'i-heroicons-shopping-bag',
        color: 'neutral' as const,
        label: this.i18n.t('product'),
      };
    }
    return {
      icon: 'i-heroicons-document-text',
      color: 'secondary' as const,
      label: this.i18n.t('article'),
    };
  });

  protected readonly displayTitle = computed(() => getDisplayTitle(this.result()));
  protected readonly displaySubtitle = computed(() => getDisplaySubtitle(this.result()));

  protected readonly resultUrl = (result: SearchResult) => {
    if (result.contentType === 'product') {
      return this.urls.productUrl(result.master, result.slug);
    } else if (result.contentType === 'blog_post') {
      return this.urls.blogPostUrl(result.master, result.slug);
    }
    return '/';
  };
}
