import { Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiSelect } from '@ui/select/select';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { ListProductReviewsResponse, ProductReview } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { DEFAULT_REVIEW_SORT, REVIEW_SORT_KEYS, REVIEW_SORTS } from '@app/utils/review-sort';
import type { ReviewSort } from '@app/utils/review-sort';
import { ProductReviewsItem } from './item';
import { MESSAGES } from './list.i18n';

/** Reviews shown before "show all". */
const PREVIEW_COUNT = 3;

/**
 * A product's reviews as the product page reads them: three at first,
 * then every review of the first page, then a page more per click, in
 * the order the reader picks (newest, highest, lowest).
 *
 * The first page, in the default order, is the page's own: it is fetched
 * on the server because it also feeds Schema.org. Another order and
 * later pages are fetched here, on demand, and a new `firstPage` (the
 * page refreshed after a review changed) starts the list over.
 */
@Component({
  selector: 'app-product-reviews-list',
  imports: [ProductReviewsItem, UiButton, UiSelect, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class ProductReviewsList {
  readonly productId = input.required<number>();
  readonly firstPage = input.required<ListProductReviewsResponse | null | undefined>();

  protected readonly countTo = countTo;
  protected readonly PREVIEW_COUNT = PREVIEW_COUNT;

  protected readonly i18n = useStoreI18n('components/Product/Reviews/List', MESSAGES);
  protected readonly sort = signal<ReviewSort>(DEFAULT_REVIEW_SORT);
  protected readonly expanded = signal(false);

  /** The first page of a non-default order; the default order reads `firstPage`. */
  private readonly sortedFirst = signal<ListProductReviewsResponse | null>(null);

  private readonly laterPages = signal<ProductReview[][]>([]);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  private readonly first = computed(() =>
    this.sort() === DEFAULT_REVIEW_SORT ? this.firstPage() : this.sortedFirst(),
  );
  private readonly loaded = computed(() => [...(this.first()?.results ?? []), ...this.laterPages().flat()]);
  protected readonly total = computed(() => this.first()?.count ?? 0);
  protected readonly visible = computed(() =>
    this.expanded() ? this.loaded() : this.loaded().slice(0, PREVIEW_COUNT),
  );
  protected readonly hasMore = computed(() => this.total() > this.visible().length);

  /** The pick shows once there is more than one review to order. */
  protected readonly sortable = computed(() => (this.firstPage()?.count ?? 0) > 1);

  protected readonly sortItems = computed(() =>
    REVIEW_SORT_KEYS.map((value) => ({ value, label: this.i18n.t(`sort.${value}`) })),
  );

  /**
   * Bumped by every restart (a new sort, a refreshed first page). A request
   * belongs to the generation it started in, and an answer from an older
   * one is dropped whole: its data, its error and its end of loading, which
   * would otherwise land on a list that has moved on.
   */
  private generation = 0;

  private readonly loadFirstOfSort = () =>
    this.load(
      () => this.fetchPage(1),
      (page) => {
        this.sortedFirst.set(page);
      },
    );

  private readonly loadNextPage = () =>
    this.load(
      () => this.fetchPage(this.laterPages().length + 2),
      (page) => {
        this.laterPages.set([...this.laterPages(), page.results ?? []]);
      },
    );

  protected readonly retry = () =>
    this.sort() !== DEFAULT_REVIEW_SORT && !this.sortedFirst() ? this.loadFirstOfSort() : this.loadNextPage();

  constructor() {
    watch(this.sort, () => this.restart());
    watch(this.firstPage, () => this.restart());
  }

  private fetchPage(page: number) {
    return $api<ListProductReviewsResponse>(`/api/products/${this.productId()}/reviews`, {
      query: { ordering: REVIEW_SORTS[this.sort()], page },
    });
  }

  /**
   * Runs one request with the list's loading and error states around it.
   * A second "more" while one is pending is ignored; a restart clears
   * `loading` itself, so its request is never skipped.
   */
  private async load<T>(request: () => Promise<T>, apply: (value: T) => void) {
    if (this.loading()) return;
    const mine = this.generation;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const value = await request();
      if (mine === this.generation) apply(value);
    } catch (error) {
      if (mine !== this.generation) return;
      log.error({ action: 'reviews:load', error });
      this.failed.set(true);
    } finally {
      if (mine === this.generation) this.loading.set(false);
    }
  }

  protected async showMore() {
    if (!this.expanded()) {
      this.expanded.set(true);
      if (this.loaded().length > PREVIEW_COUNT) return;
    }
    await this.loadNextPage();
  }

  private restart() {
    this.generation++;
    this.laterPages.set([]);
    this.sortedFirst.set(null);
    this.failed.set(false);
    this.loading.set(false);
    if (this.sort() !== DEFAULT_REVIEW_SORT) void this.loadFirstOfSort();
  }
}
