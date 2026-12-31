import { booleanAttribute, Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useState } from '@core/app-context';
import { useEventListener } from '@core/browser';
import { useI18n } from '@core/i18n';
import { onDestroy, onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { useRoute, useRouter } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { PaginationCursorStateEnum } from '@shared/types/enum/index';
import type { CursorState, PaginationCursorStateType, Pagination } from '@shared/types/pagination';
import { clearCursorState } from '@app/utils/pagination';

export type CursorKey = PaginationCursorStateEnum | PaginationCursorStateType;
/** Where the pages around this one are. */
export type CursorLinks = NonNullable<Pagination<unknown>['links']>;

@Component({
  selector: 'app-pagination-cursor',
  imports: [UiAttrs, UiButton],
  host: { 'data-host': '' },
  templateUrl: './cursor.html',
})
export class PaginationCursor {
  readonly cursorKey = input.required<CursorKey>();
  readonly links = input.required<CursorLinks | undefined>();
  readonly loading = input(false, { transform: booleanAttribute });
  readonly useRouteQuery = input(false, { transform: booleanAttribute });
  readonly strategy = input<'button' | 'scroll', 'button' | 'scroll' | undefined>('button', {
    transform: orDefault<'button' | 'scroll'>('button'),
  });
  readonly totalPages = input<number, number | undefined>(1, { transform: orDefault<number>(1) });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly infiniteScrollTriggerRef = viewChild<ElementRef<HTMLElement>>('infiniteScrollTriggerRef');
  private readonly infiniteScrollTrigger = computed(() => this.infiniteScrollTriggerRef()?.nativeElement);
  protected readonly i18n = useI18n();

  private readonly getCursorFromUrl = (url: string): string => {
    try {
      const params = new URLSearchParams(url.split('?')[1]);
      return params.get('cursor') || '';
    } catch (error) {
      log.error({ action: 'pagination:cursorExtract', error });
      return '';
    }
  };

  private readonly router = useRouter();
  private readonly route = useRoute();
  private readonly cursorState = useState<CursorState>('cursor-state');
  private readonly currentState = computed(() => ({ ...this.cursorState() }));
  private readonly currentCursor = computed(() => this.currentState()[this.cursorKey()]);

  private readonly nextCursor = computed(() => {
    const next = this.links()?.next;
    if (!next) {
      return '';
    }
    return this.getCursorFromUrl(next);
  });

  private readonly hasMore = computed(() => {
    return this.nextCursor() !== '' && this.totalPages() > 1;
  });

  private readonly showButton = computed(() => {
    if (this.strategy() === 'scroll' || this.totalPages() === 1) return false;
    if (this.loading()) return true;
    return this.nextCursor() !== this.currentCursor();
  });

  protected readonly showLoadMoreButton = computed(() => {
    return this.nextCursor() && this.showButton() && this.strategy() === 'button' && this.totalPages() > 1;
  });

  protected readonly shouldShowTrigger = computed(() => {
    return this.strategy() === 'scroll' && this.hasMore();
  });

  private observer: IntersectionObserver | null = null;
  private readonly isLoadingMore = signal(false);

  protected readonly loadMore = async () => {
    if (!this.nextCursor() || this.loading() || this.isLoadingMore()) {
      return;
    }

    if (this.nextCursor() !== this.currentCursor()) {
      this.isLoadingMore.set(true);

      try {
        this.cursorState.set({ ...this.currentState(), [this.cursorKey()]: this.nextCursor() });

        if (this.useRouteQuery()) {
          await this.router.push({
            path: this.route.path,
            query: {
              ...this.route.query,
              cursor: this.nextCursor(),
            },
          });
        }
      } catch (error) {
        log.error({ action: 'pagination:loadMore', error });
      } finally {
        setTimeout(() => {
          this.isLoadingMore.set(false);
        }, 500);
      }
    }
  };

  private readonly createObserver = () => {
    if (this.observer || this.strategy() !== 'scroll' || !this.infiniteScrollTrigger() || !this.hasMore()) {
      return;
    }

    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && this.hasMore() && !this.isLoadingMore()) {
              this.loadMore();
            }
          });
        },
        {
          root: null,
          rootMargin: '200px',
          threshold: 0.1,
        },
      );

      this.observer.observe(this.infiniteScrollTrigger()!);
    } else {
      log.warn('pagination', 'IntersectionObserver is not supported by this browser.');
      this.loadMore();
    }
  };

  private readonly destroyObserver = () => {
    if (this.observer && this.infiniteScrollTrigger()) {
      this.observer.unobserve(this.infiniteScrollTrigger()!);
      this.observer.disconnect();
      this.observer = null;
    }
  };

  private readonly handleResize = () => {
    if (this.observer) {
      this.destroyObserver();
      this.createObserver();
    }
  };

  private resizeTimeout: NodeJS.Timeout | null = null;

  private readonly debouncedHandleResize = () => {
    if (this.resizeTimeout) {
      clearTimeout(this.resizeTimeout);
    }
    this.resizeTimeout = setTimeout(() => {
      this.handleResize();
      this.resizeTimeout = null;
    }, 300);
  };

  constructor() {
    useEventListener('resize', this.debouncedHandleResize);
    onMounted(() => {
      if (this.strategy() === 'scroll') {
        this.createObserver();
      }
    });
    watch(
      [() => this.strategy(), () => this.hasMore(), () => this.infiniteScrollTrigger()],
      ([newStrategy, newHasMore, newTrigger], [oldStrategy]) => {
        if (newStrategy !== oldStrategy) {
          this.destroyObserver();
        }
        if (newStrategy === 'scroll' && newHasMore && newTrigger) {
          if (!this.observer) {
            this.createObserver();
          }
        } else {
          this.destroyObserver();
        }
      },
    );
    onDestroy(() => {
      this.destroyObserver();
      clearCursorState();
    });
  }
}
