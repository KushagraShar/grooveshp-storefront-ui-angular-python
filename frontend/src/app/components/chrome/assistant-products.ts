import { Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { UiButton } from '@ui/button/button';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { ProductRetrieve } from '@shared/openapi/types.gen';
import type { ShopChatProducts } from '@app/composables/use-shop-chat';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { ChromeAssistantProductCard } from './assistant-product-card';
import { MESSAGES } from './assistant-products.i18n';

/**
 * The product list one `products` event stands for. The event carries ids
 * only; each product is loaded here through the storefront's own product
 * API, all in parallel, so the cards show current data at this shopper's
 * price. A product that cannot be loaded (gone, or inactive) is dropped
 * silently — the assistant's text still stands.
 */
@Component({
  selector: 'app-chrome-assistant-products',
  imports: [ChromeAssistantProductCard, UiButton, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './assistant-products.html',
})
export class ChromeAssistantProducts {
  readonly event = input.required<ShopChatProducts>();

  readonly navigate = output<void>();

  protected readonly i18n = useStoreI18n('components/Chrome/AssistantProducts', MESSAGES);
  private readonly localePath = useLocalePath();
  protected readonly products = signal<ProductRetrieve[]>([]);
  protected readonly loading = signal(true);

  // A search that matched more than it listed still says how many it found,
  // with a link to all of them, even when its cards were shown earlier in the
  // reply. A search that found nothing draws nothing: the assistant's words
  // already say so.
  private readonly isSearch = computed(() => this.event().tool === 'search_products');

  protected readonly total = computed(() => this.event().total ?? this.event().ids.length);
  protected readonly showSummary = computed(
    () => this.isSearch() && this.event().total !== undefined && this.total() > 0,
  );
  protected readonly hasCards = computed(() => this.event().ids.length > 0);

  protected readonly searchLocation = computed(() =>
    this.event().query ? this.localePath({ name: 'search', query: { query: this.event().query! } }) : undefined,
  );

  constructor() {
    onMounted(() => this.load());
  }

  private async load() {
    const results = await Promise.allSettled(
      this.event().ids.map((id) =>
        $api<ProductRetrieve>(`/api/products/${id}`, {
          query: { languageCode: this.i18n.locale() },
        }),
      ),
    );
    this.products.set(
      results.flatMap((result) => {
        if (result.status === 'rejected') {
          const status = (result.reason as { status?: number })?.status;
          if (status !== 404) {
            log.warn({ tag: 'shop-chat', message: 'product card failed to load' });
          }
          return [];
        }
        return result.value.active === false ? [] : [result.value];
      }),
    );
    this.loading.set(false);
  }
}
